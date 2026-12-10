import crypto from "crypto";
import { runOcrOnImage } from "../lib/ocrService.js";
import transactionModel from "../models/transactionModel.js";
import { generateTransactionId } from "../utils/generateTransactionId.js";
import { getImageUrl } from "../utils/s3.js";
import { PutObjectCommand } from "@aws-sdk/client-s3";
import s3 from "../config/s3.js";
import materialRateModel from "../models/materialRateModel.js";
import vendorModel from "../models/vendorModel.js";

// Add Transaction Detail Controller --
export const AddTransactionDetailController = async (req, res) => {
  try {
    const {
      storeId,
      storeName,
      storeLocation,
      storeState,
      managerName,
      vendorName,
    } = req.body;

    const createdBy = req.user.id;

    if (
      !storeId ||
      !storeName ||
      !storeLocation ||
      !storeState ||
      !managerName ||
      !vendorName
    ) {
      return res
        .status(400)
        .json({ success: false, message: "All fields are required" });
    }

    const transactionId = await generateTransactionId(storeId);

    const vendorId = await vendorModel
      .findOne({ name: vendorName })
      .select("_id")
      .lean();

    const materialId = await materialRateModel
      .findOne({ vendor: vendorId })
      .select("_id")
      .lean();

    const newTransaction = await transactionModel.create({
      transactionId,
      store: {
        storeId,
        storeName,
        storeLocation,
        storeState,
      },
      materialRateId: materialId,
      managerName,
      vendorName,
      calibration: {
        image: "",
        error: 0,
      },
      items: [],
      createdBy,
      creatorModel: req.user.role,
    });

    return res.status(201).json({
      success: true,
      message: "Transaction created successfully",
      transactionId: newTransaction.transactionId,
    });
  } catch (error) {
    console.error("Error in AddTransactionDetailController:", error);

    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Transaction ID conflict occurred. Please try again.",
      });
    }

    return res
      .status(500)
      .json({ success: false, message: "Internal Server Error" });
  }
};

// Add Transaction Items Controller --
export const TransactionItemsController = async (req, res) => {
  try {
    const { transactionId } = req.params;

    const {
      materialType,
      weight,
      weightSource,
      materialRate,
      materialRateId,
      hsn,
      gst,
    } = req.body;

    const imageFile = req.file;

    // Validate material type
    if (!materialType) {
      return res.status(400).json({
        success: false,
        message: "Material Type is required",
      });
    }

    // Validate image
    if (!imageFile) {
      return res.status(400).json({
        success: false,
        message: "Item image is required",
      });
    }

    // Validate weight
    if (
      weight === undefined ||
      weight === null ||
      weight === "" ||
      !Number.isFinite(Number(weight)) ||
      Number(weight) <= 0
    ) {
      return res.status(400).json({
        success: false,
        message: "A valid positive weight is required",
      });
    }

    // Validate material rate
    if (
      materialRate === undefined ||
      materialRate === null ||
      materialRate === "" ||
      !Number.isFinite(Number(materialRate))
    ) {
      return res.status(400).json({
        success: false,
        message: "A valid material rate is required",
      });
    }

    // Validate HSN
    if (
      hsn === undefined ||
      hsn === null ||
      String(hsn).trim() === ""
    ) {
      return res.status(400).json({
        success: false,
        message: "HSN is required",
      });
    }

    // Validate GST
    if (
      gst === undefined ||
      gst === null ||
      gst === "" ||
      !Number.isFinite(Number(gst)) ||
      Number(gst) < 0 ||
      Number(gst) > 100
    ) {
      return res.status(400).json({
        success: false,
        message: "GST must be between 0 and 100",
      });
    }

    // Validate weight source
    if (
      !weightSource ||
      !["manually", "system"].includes(weightSource)
    ) {
      return res.status(400).json({
        success: false,
        message: "weightSource must be 'manually' or 'system'",
      });
    }

    // Fetch transaction
    const transactionMeta = await transactionModel
      .findOne({ transactionId })
      .select("calibration.error items.itemNo")
      .lean();

    if (!transactionMeta) {
      return res.status(404).json({
        success: false,
        message: "Transaction not found",
      });
    }

    // Calculate corrected weight
    const positiveWeight = Math.abs(Number(weight));

    const calibrationError = Number(
      transactionMeta.calibration?.error || 0
    );

    const finalWeight = Number(
      (positiveWeight - calibrationError).toFixed(3)
    );

    if (!Number.isFinite(finalWeight) || finalWeight <= 0) {
      return res.status(400).json({
        success: false,
        message: "Corrected weight must be greater than zero",
      });
    }

    // Generate next item number
    const nextItemNo =
      (transactionMeta.items?.length || 0) + 1;

    const rate = Number(materialRate);
    const gstRate = Number(gst);

    // Calculate item totals
    const withoutGSTtotal = Number(
      (rate * finalWeight).toFixed(2)
    );

    const withGSTtotal = Number(
      (withoutGSTtotal * (1 + gstRate / 100)).toFixed(2)
    );

    // Generate S3 image key
    const extension =
      imageFile.originalname.split(".").pop() ||
      imageFile.mimetype.split("/")[1] ||
      "jpg";

    const imageKey =
      `transactions/${transactionId}/items/` +
      `item-${nextItemNo}-${crypto.randomUUID()}.${extension}`;

    // Upload image
    await s3.send(
      new PutObjectCommand({
        Bucket: process.env.AWS_BUCKET,
        Key: imageKey,
        Body: imageFile.buffer,
        ContentType: imageFile.mimetype,
      })
    );

    // Prepare update fields
    const updateFields = {};

    if (materialRateId) {
      updateFields.materialRateId = materialRateId;
    }

    // Add item to transaction
    const updatedTransaction = await transactionModel.findOneAndUpdate(
      { transactionId },
      {
        $push: {
          items: {
            itemNo: nextItemNo,
            materialType,
            materialRate: rate,
            image: imageKey,
            weight: finalWeight,
            weightSource,
            hsn: String(hsn).trim(),
            gst: gstRate,
            withoutGSTtotal,
            withGSTtotal,
          },
        },
        ...(Object.keys(updateFields).length > 0
          ? { $set: updateFields }
          : {}),
      },
      {
        new: true,
        runValidators: true,
      }
    );

    if (!updatedTransaction) {
      return res.status(404).json({
        success: false,
        message: "Transaction not found",
      });
    }

    // Calculate grand totals
    let withoutGST = {
      total: 0,
      receivable: 0,
      payable: 0,
      net: 0,
    };

    let withGST = {
      total: 0,
      receivable: 0,
      payable: 0,
      net: 0,
    };

    for (const item of updatedTransaction.items) {
      const baseAmount = Number(item.withoutGSTtotal);

      const gstAmount = Number(item.withGSTtotal);

      // Without GST calculations
      withoutGST.total += baseAmount;

      if (baseAmount > 0) {
        withoutGST.receivable += baseAmount;
      } else if (baseAmount < 0) {
        withoutGST.payable += Math.abs(baseAmount);
      }

      // With GST calculations
      withGST.total += gstAmount;

      if (gstAmount > 0) {
        withGST.receivable += gstAmount;
      } else if (gstAmount < 0) {
        withGST.payable += Math.abs(gstAmount);
      }
    }

    // Round totals
    withoutGST.total = Number(withoutGST.total.toFixed(2));
    withoutGST.receivable = Number(withoutGST.receivable.toFixed(2));
    withoutGST.payable = Number(withoutGST.payable.toFixed(2));

    withoutGST.net = Number(
      (withoutGST.receivable - withoutGST.payable).toFixed(2)
    );

    withGST.total = Number(withGST.total.toFixed(2));
    withGST.receivable = Number(withGST.receivable.toFixed(2));
    withGST.payable = Number(withGST.payable.toFixed(2));

    withGST.net = Number(
      (withGST.receivable - withGST.payable).toFixed(2)
    );

    // Update grand totals
    updatedTransaction.grandTotal = {
      withoutGST,
      withGSTtotal: withGST,
    };

    await updatedTransaction.save();

    return res.status(200).json({
      success: true,
      message: "Item added successfully",
      itemAmount: withoutGSTtotal,
      itemWithGST: withGSTtotal,
      items: updatedTransaction.items,
      grandTotal: updatedTransaction.grandTotal,
    });

  } catch (error) {
    console.error(
      "Error in TransactionItemsController:",
      error
    );

    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
    });
  }
};

// Not in use 
export const recognizeWithGeminiController = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: "Image is required" });
    }

    const weight = await runOcrOnImage(req.file.buffer);

    res.json({
      success: true,
      weight,
    });
  } catch (err) {
    console.error("Error in recognizeWithGeminiController:", err);
    res.status(500).json({
      success: false,
      error: "Internal Server Error",
    });
  }
};

// Transaction Calibration Controller --
export const TransactionCalibrationController = async (req, res) => {
  try {
    const { transactionId } = req.params;
    const { fetchWeight, enterWeight } = req.body;

    const imageFile = req.file;

    if (!imageFile || !fetchWeight || !enterWeight) {
      return res.status(400).json({
        success: false,
        message: "All fields are required",
      });
    }

    const fw = parseFloat(fetchWeight) || 0;
    const ew = parseFloat(enterWeight) || 0;
    const error = parseFloat(Math.abs(fw - ew).toFixed(3));

    if (error > 0.1) {
      return res.status(400).json({
        success: false,
        message: "Zero error must be less than or equal to 0.1 kg",
      });
    }

    //  Upload calibration image to S3

    const extension =
      imageFile.originalname.split(".").pop() ||
      imageFile.mimetype.split("/")[1] ||
      "jpg";

    const imageKey = `transactions/${transactionId}/calibration.${extension}`;

    await s3.send(
      new PutObjectCommand({
        Bucket: process.env.AWS_BUCKET,
        Key: imageKey,
        Body: imageFile.buffer,
        ContentType: imageFile.mimetype,
      }),
    );

    // Update MongoDB

    const updatedTransaction = await transactionModel
      .findOneAndUpdate(
        { transactionId },
        {
          $set: {
            calibration: {
              image: imageKey,
              error,
            },
          },
        },
        {
          new: true,
          select: "calibration",
        },
      )
      .lean();

    if (!updatedTransaction) {
      return res.status(404).json({
        success: false,
        message: "Transaction not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Calibration added successfully",
      calibration: updatedTransaction.calibration,
      error: updatedTransaction.calibration.error.toFixed(3),
    });
  } catch (error) {
    console.error("Error in TransactionCalibrationController:", error);
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
    });
  }
};

// Store Total Transaction Controller with pagination and store details --
export const StoreTotalTransactionController = async (req, res) => {
  const { storeId } = req.params;

  // Pagination parameters
  const page = Math.max(parseInt(req.query.page) || 1, 1);
  const limit = Math.max(parseInt(req.query.limit) || 4, 1);
  const skip = (page - 1) * limit;

  try {
    const transactions = await transactionModel
      .find({ "store.storeId": storeId })
      .select({
        transactionId: 1,
        managerName: 1,
        createdAt: 1,
        "store.storeId": 1,
        "store.storeName": 1,
        createdBy: 1,
        creatorModel: 1,
        itemsCount: { $size: "$items" },
      })
      .sort({ createdAt: 1 })
      .skip(skip)
      .limit(limit)
      .lean();

    if (!transactions || transactions.length === 0) {
      return res.status(200).json({
        success: true,
        transactions: [],
        hasMore: false,
      });
    }

    const totalCount = await transactionModel.countDocuments({
      "store.storeId": storeId,
    });

    const StoreDetail = {
      storeId: transactions[0].store.storeId,
      storeName: transactions[0].store.storeName,
    };

    const formattedTransactions = transactions.map((txn) => ({
      transactionId: txn.transactionId,
      managerName: txn.managerName,
      item: txn.itemsCount,
      createdAt: txn.createdAt,
      creatorType: txn.creatorModel,
    }));

    formattedTransactions.reverse();

    return res.status(200).json({
      success: true,
      message: "Store transactions fetched successfully",
      transactions: formattedTransactions,
      store: StoreDetail,
      page,
      hasMore: skip + transactions.length < totalCount,
    });
  } catch (error) {
    console.error("Error in StoreTotalTransactionController:", error);
    return res
      .status(500)
      .json({ success: false, message: "Internal Server Error" });
  }
};

// Particular Transaction Controller with all details --
export const ParticularTransactionController = async (req, res) => {
  const transactionId = req.params.transactionId;

  try {
    const txn = await transactionModel
      .findOne({ transactionId })
      .select(
        "transactionId managerName vendorName calibration store items createdAt updatedAt",
      )
      .lean();

    // If no transaction is found, return a 404 immediately
    if (!txn) {
      return res.status(404).json({
        success: false,
        message: "Transaction not found",
      });
    }

    const formattedTransaction = {
      transactionId: txn.transactionId,
      managerName: txn.managerName,
      vendorName: txn.vendorName,
      calibration: {
        image: getImageUrl(txn.calibration?.image) || null,
        error: txn.calibration?.error || null,
      },
      store: {
        storeId: txn.store?.storeId || null,
        storeName: txn.store?.storeName || null,
        storeLocation: txn.store?.storeLocation || null,
      },

      items: Array.isArray(txn.items)
        ? txn.items.map((item) => ({
          itemNo: item.itemNo,
          materialType: item.materialType,
          materialRate: item.materialRate,
          image: getImageUrl(item.image) || null,
          weight: item.weight,
          weightSource: item.weightSource,
          aiWeight: item.aiWeight,
          createdAt: item.createdAt,
          updatedAt: item.updatedAt,
        }))
        : [],
      createdAt: txn.createdAt,
      updatedAt: txn.updatedAt,
    };

    return res.status(200).json({
      success: true,
      message: "Transaction fetched successfully",
      transactions: [formattedTransaction],
    });
  } catch (error) {
    console.error("Error in ParticularTransactionController:", error);
    return res
      .status(500)
      .json({ success: false, message: "Internal Server Error" });
  }
};

// Get total transaction of all store --
export const AllTransactionsController = async (req, res) => {
  try {
    const page = Math.max(parseInt(req.query.page) || 1, 1);
    const limit = Math.max(parseInt(req.query.limit) || 3, 1);
    const skip = (page - 1) * limit;

    const transactions = await transactionModel
      .find()
      .select({
        transactionId: 1,
        managerName: 1,
        vendorName: 1,
        "calibration.image": 1,
        "store.storeId": 1,
        "store.storeName": 1,
        "store.storeLocation": 1,
        items: 1,
        createdAt: 1,
        updatedAt: 1,
      })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .allowDiskUse()
      .lean();

    if (!transactions || transactions.length === 0) {
      return res.status(200).json({
        success: true,
        transactions: [],
        hasMore: false,
      });
    }

    const totalCount = await transactionModel.estimatedDocumentCount();

    const formattedTransactions = transactions.map((txn) => ({
      transactionId: txn.transactionId,
      managerName: txn.managerName,
      vendorName: txn.vendorName,
      calibration: {
        image: getImageUrl(txn.calibration?.image) || null,
      },
      store: {
        storeId: txn.store?.storeId || null,
        storeName: txn.store?.storeName || null,
        storeLocation: txn.store?.storeLocation || null,
      },
      items: (txn.items || []).map((item) => ({
        itemNo: item.itemNo,
        materialType: item.materialType,
        image: getImageUrl(item.image) || null,
        weight: item.weight,
        weightSource: item.weightSource,
        createdAt: item.createdAt,
        updatedAt: item.updatedAt,
      })),
      createdAt: txn.createdAt,
      updatedAt: txn.updatedAt,
    }));

    return res.status(200).json({
      success: true,
      message: "All transactions fetched successfully",
      transactions: formattedTransactions,
      page,
      hasMore: skip + transactions.length < totalCount,
    });
  } catch (error) {
    console.error("Error in AllTransactionController:", error);
    return res
      .status(500)
      .json({ success: false, message: "Internal Server Error" });
  }
};

// Selected Transaction Items Controller --
export const SelectedTransactionItemsController = async (req, res) => {
  const { transactionId } = req.params;

  try {
    const transaction = await transactionModel
      .findOne({ transactionId })
      .select({
        vendorName: 1,
        items: 1,
        _id: 0,
      })
      .lean();

    if (!transaction) {
      return res.status(404).json({
        success: false,
        message: "Transaction not found",
      });
    }

    transaction.items = transaction.items.map((item) => ({
      ...item,
      image: getImageUrl(item.image),
    }));

    return res.status(200).json({
      success: true,
      message: "Transaction fetched successfully",
      vendorName: transaction.vendorName,
      items: transaction.items,
    });
  } catch (error) {
    console.error("Error in SelectedTransactionItemsController:", error);

    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
    });
  }
};

// Transaction Summary Controller
export const TransactionSummaryController = async (req, res) => {
  try {
    const { from, to } = req.query;

    const matchStage = {};

    if ((from && !to) || (!from && to)) {
      return res.status(400).json({
        success: false,
        message: "Please provide both 'from' and 'to' dates.",
      });
    }

    if (from && to) {
      const datePattern = /^\d{4}-\d{2}-\d{2}$/;

      if (!datePattern.test(from) || !datePattern.test(to)) {
        return res.status(400).json({
          success: false,
          message: "Dates must use YYYY-MM-DD format.",
        });
      }

      const startDate = new Date(`${from}T00:00:00.000Z`);
      const endDate = new Date(`${to}T00:00:00.000Z`);

      if (
        Number.isNaN(startDate.getTime()) ||
        Number.isNaN(endDate.getTime()) ||
        startDate.toISOString().slice(0, 10) !== from ||
        endDate.toISOString().slice(0, 10) !== to
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid date. Please provide valid calendar dates.",
        });
      }

      if (startDate > endDate) {
        return res.status(400).json({
          success: false,
          message: "'from' date cannot be later than 'to' date.",
        });
      }

      const endExclusive = new Date(endDate);
      endExclusive.setUTCDate(endExclusive.getUTCDate() + 1);

      matchStage.createdAt = {
        $gte: startDate,
        $lt: endExclusive,
      };
    }

    const [summary] = await transactionModel.aggregate([
      {
        $match: matchStage,
      },
      {
        $group: {
          _id: null,
          transactionCount: { $sum: 1 },

          // Without GST
          withoutGST: {
            $sum: 0,
          },
          withoutGSTTotal: {
            $sum: {
              $ifNull: ["$grandTotal.withoutGST.total", 0],
            },
          },
          withoutGSTReceivable: {
            $sum: {
              $ifNull: ["$grandTotal.withoutGST.receivable", 0],
            },
          },
          withoutGSTPayable: {
            $sum: {
              $ifNull: ["$grandTotal.withoutGST.payable", 0],
            },
          },
          withoutGSTNet: {
            $sum: {
              $ifNull: ["$grandTotal.withoutGST.net", 0],
            },
          },

          // With GST
          withGSTTotal: {
            $sum: {
              $ifNull: ["$grandTotal.withGSTtotal.total", 0],
            },
          },
          withGSTReceivable: {
            $sum: {
              $ifNull: ["$grandTotal.withGSTtotal.receivable", 0],
            },
          },
          withGSTPayable: {
            $sum: {
              $ifNull: ["$grandTotal.withGSTtotal.payable", 0],
            },
          },
          withGSTNet: {
            $sum: {
              $ifNull: ["$grandTotal.withGSTtotal.net", 0],
            },
          },
        },
      },
      {
        $project: {
          _id: 0,
          transactionCount: 1,

          withoutGST: {
            total: { $round: ["$withoutGSTTotal", 2] },
            receivable: { $round: ["$withoutGSTReceivable", 2] },
            payable: { $round: ["$withoutGSTPayable", 2] },
            net: { $round: ["$withoutGSTNet", 2] },
          },

          withGST: {
            total: { $round: ["$withGSTTotal", 2] },
            receivable: { $round: ["$withGSTReceivable", 2] },
            payable: { $round: ["$withGSTPayable", 2] },
            net: { $round: ["$withGSTNet", 2] },
          },
        },
      },
    ]);

    const result = summary || {
      transactionCount: 0,
      withoutGST: {
        total: 0,
        receivable: 0,
        payable: 0,
        net: 0,
      },
      withGST: {
        total: 0,
        receivable: 0,
        payable: 0,
        net: 0,
      },
    };

    return res.status(200).json({
      success: true,
      message:
        from && to
          ? "Transaction summary fetched for the selected date range."
          : "Transaction summary fetched successfully.",
      dateRange: from && to ? { from, to } : null,
      summary: result,
    });
  } catch (error) {
    console.error("Error in TransactionSummaryController:", error);

    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
    });
  }
};

// Invoice Transaction Controller
export const TransactionInvoiceController = async (req, res) => {
  try {
    const { from, to, storeId } = req.query;

    const matchStage = {};

    // Validate date parameters.
    if ((from && !to) || (!from && to)) {
      return res.status(400).json({
        success: false,
        message: "Please provide both 'from' and 'to' dates.",
      });
    }

    // Filter by store only when storeId is provided.
    if (storeId) {
      matchStage["store.storeId"] = storeId;
    }

    if (from && to) {
      const datePattern = /^\d{4}-\d{2}-\d{2}$/;

      if (!datePattern.test(from) || !datePattern.test(to)) {
        return res.status(400).json({
          success: false,
          message: "Dates must use YYYY-MM-DD format.",
        });
      }

      const startDate = new Date(`${from}T00:00:00.000Z`);
      const endDate = new Date(`${to}T00:00:00.000Z`);

      if (
        Number.isNaN(startDate.getTime()) ||
        Number.isNaN(endDate.getTime()) ||
        startDate.toISOString().slice(0, 10) !== from ||
        endDate.toISOString().slice(0, 10) !== to
      ) {
        return res.status(400).json({
          success: false,
          message: "Please provide valid calendar dates.",
        });
      }

      if (startDate > endDate) {
        return res.status(400).json({
          success: false,
          message: "'from' date cannot be later than 'to' date.",
        });
      }

      const endExclusive = new Date(endDate);
      endExclusive.setUTCDate(endExclusive.getUTCDate() + 1);

      matchStage.createdAt = {
        $gte: startDate,
        $lt: endExclusive,
      };
    }

    const groupedItems = await transactionModel.aggregate([
      // Filter transactions by date and optionally by store.
      {
        $match: matchStage,
      },

      // Separate transaction items.
      {
        $unwind: "$items",
      },

      // Group by store, material, HSN and GST.
      {
        $group: {
          _id: {
            storeId: "$store.storeId",
            materialType: "$items.materialType",
            hsn: "$items.hsn",
            gst: "$items.gst",
          },

          quantity: {
            $sum: {
              $ifNull: ["$items.weight", 0],
            },
          },

          // Total without GST.
          withoutGSTtotal: {
            $sum: {
              $ifNull: [
                "$items.withoutGSTtotal",
                {
                  $multiply: [
                    { $ifNull: ["$items.materialRate", 0] },
                    { $ifNull: ["$items.weight", 0] },
                  ],
                },
              ],
            },
          },

          // Total including GST.
          withGSTtotal: {
            $sum: {
              $ifNull: [
                "$items.withGSTtotal",
                {
                  $multiply: [
                    {
                      $multiply: [
                        { $ifNull: ["$items.materialRate", 0] },
                        { $ifNull: ["$items.weight", 0] },
                      ],
                    },
                    {
                      $add: [
                        1,
                        {
                          $divide: [
                            { $ifNull: ["$items.gst", 0] },
                            100,
                          ],
                        },
                      ],
                    },
                  ],
                },
              ],
            },
          },
        },
      },

      // Sort results.
      {
        $sort: {
          "_id.storeId": 1,
          "_id.materialType": 1,
          "_id.hsn": 1,
          "_id.gst": 1,
        },
      },
    ]);

    // Prepare Excel export rows.
    const rows = groupedItems.map((item) => {
      const withoutGST = Number(
        item.withoutGSTtotal.toFixed(2)
      );

      const withGST = Number(
        item.withGSTtotal.toFixed(2)
      );

      return {
        "Cost Center": "",
        "Store Code": item._id.storeId ?? "",
        gstin_of_consignee: "",
        legal_name_of_consignee: "",
        address1_of_consignee: "",
        address2_of_consignee: "",
        place_of_consignee: "",
        pincode_of_consignee: "",
        state_of_supply: "",
        document_number: "",
        document_date: "",
        ref_document_number: "",
        note_type: "",
        reason: "",
        original_document_number: "",
        original_document_date: "",
        po_number: "",
        order_dt: "",
        p_due_date: "",
        s_dt: "",
        item_code: "",

        // HSN and GST from database.
        hsn_code: item._id.hsn ?? "0",

        product_name_item: item._id.materialType ?? "",
        product_description_item: item._id.materialType ?? "",
        unit_of_product_item: "Kgs",

        quantity_item: Number(item.quantity.toFixed(3)),

        // Without GST.
        taxable_amount_item: withoutGST,

        discount: "",

        // GST percentage.
        gst_rate_item: item._id.gst ?? 0,

        cess_amount_item: "",
        freight_amount: "",
        ins_amount: "",
        pack_for_amount: "",
        supply_type: "",
        sub_supply_type: "",
        document_type: "",
        transporter_id: "",
        transporter_name: "",
        approximate_distance: "",
        transportation_mode: "",
        vehicle_number: "",
        vehicle_type: "",
        transporter_doc_no: "",
        transporter_doc_date: "",
        order_id: "",
        ref_order_id: "",
        original_order_id: "",
        is_amended: "",
        return_period: "",
        delivery_challan: "",
        dispatch_date: "",
        actual_to_state: "",
        tcs_rate: "",

        // With GST.
        "Including Tax": withGST,

        // Explicit totals for API consumers.
        withoutGSTtotal: withoutGST,
        withGSTtotal: withGST,
      };
    });

    return res.status(200).json({
      success: true,
      message: storeId
        ? "Store transaction export data fetched successfully."
        : "Transaction export data fetched successfully.",

      storeId: storeId || null,
      dateRange: from && to ? { from, to } : null,

      count: rows.length,
      data: rows,
    });
  } catch (error) {
    console.error("Error in TransactionInvoiceController:", error);

    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
    });
  }
};

// Transaction Summary Controller by StoreId
export const TransactionStoreSummaryController = async (req, res) => {
  try {
    const { storeId, from, to } = req.query;

    if (!storeId) {
      return res.status(400).json({
        success: false,
        message: "storeId is required.",
      });
    }

    if ((from && !to) || (!from && to)) {
      return res.status(400).json({
        success: false,
        message: "Please provide both 'from' and 'to' dates.",
      });
    }

    const matchStage = {
      "store.storeId": storeId,
    };

    if (from && to) {
      const datePattern = /^\d{4}-\d{2}-\d{2}$/;

      if (!datePattern.test(from) || !datePattern.test(to)) {
        return res.status(400).json({
          success: false,
          message: "Dates must use YYYY-MM-DD format.",
        });
      }

      const startDate = new Date(`${from}T00:00:00.000Z`);
      const endDate = new Date(`${to}T00:00:00.000Z`);

      if (
        Number.isNaN(startDate.getTime()) ||
        Number.isNaN(endDate.getTime()) ||
        startDate.toISOString().slice(0, 10) !== from ||
        endDate.toISOString().slice(0, 10) !== to
      ) {
        return res.status(400).json({
          success: false,
          message: "Please provide valid calendar dates.",
        });
      }

      if (startDate > endDate) {
        return res.status(400).json({
          success: false,
          message: "'from' date cannot be later than 'to' date.",
        });
      }

      const endExclusive = new Date(endDate);
      endExclusive.setUTCDate(endExclusive.getUTCDate() + 1);

      matchStage.createdAt = {
        $gte: startDate,
        $lt: endExclusive,
      };
    }

    const [summary] = await transactionModel.aggregate([
      {
        $match: matchStage,
      },
      {
        $group: {
          _id: null,
          transactionCount: { $sum: 1 },

          // Without GST
          withoutGSTTotal: {
            $sum: {
              $ifNull: ["$grandTotal.withoutGST.total", 0],
            },
          },
          withoutGSTReceivable: {
            $sum: {
              $ifNull: ["$grandTotal.withoutGST.receivable", 0],
            },
          },
          withoutGSTPayable: {
            $sum: {
              $ifNull: ["$grandTotal.withoutGST.payable", 0],
            },
          },
          withoutGSTNet: {
            $sum: {
              $ifNull: ["$grandTotal.withoutGST.net", 0],
            },
          },

          // With GST
          withGSTTotal: {
            $sum: {
              $ifNull: ["$grandTotal.withGSTtotal.total", 0],
            },
          },
          withGSTReceivable: {
            $sum: {
              $ifNull: ["$grandTotal.withGSTtotal.receivable", 0],
            },
          },
          withGSTPayable: {
            $sum: {
              $ifNull: ["$grandTotal.withGSTtotal.payable", 0],
            },
          },
          withGSTNet: {
            $sum: {
              $ifNull: ["$grandTotal.withGSTtotal.net", 0],
            },
          },
        },
      },
      {
        $project: {
          _id: 0,
          transactionCount: 1,

          withoutGST: {
            total: { $round: ["$withoutGSTTotal", 2] },
            receivable: { $round: ["$withoutGSTReceivable", 2] },
            payable: { $round: ["$withoutGSTPayable", 2] },
            net: { $round: ["$withoutGSTNet", 2] },
          },

          withGST: {
            total: { $round: ["$withGSTTotal", 2] },
            receivable: { $round: ["$withGSTReceivable", 2] },
            payable: { $round: ["$withGSTPayable", 2] },
            net: { $round: ["$withGSTNet", 2] },
          },
        },
      },
    ]);

    return res.status(200).json({
      success: true,
      message: "Store transaction summary fetched successfully.",
      storeId,
      dateRange: from && to ? { from, to } : null,
      summary: summary || {
        transactionCount: 0,
        withoutGST: {
          total: 0,
          receivable: 0,
          payable: 0,
          net: 0,
        },
        withGST: {
          total: 0,
          receivable: 0,
          payable: 0,
          net: 0,
        },
      },
    });
  } catch (error) {
    console.error("Error in TransactionStoreSummaryController:", error);

    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
    });
  }
};

// Metrio Format Data Controller
export const MetrioFormatDataController = async (req, res) => {
  try {
    const { year, month } = req.params;

    // Validate year and month
    const selectedYear = Number(year);
    const selectedMonth = Number(month);

    if (
      !Number.isInteger(selectedYear) ||
      selectedYear < 2000 ||
      selectedYear > 9999 ||
      !Number.isInteger(selectedMonth) ||
      selectedMonth < 1 ||
      selectedMonth > 12
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid year or month",
      });
    }

    // Calculate date range
    const startDate = new Date(Date.UTC(selectedYear, selectedMonth - 1, 1));

    const endDate = new Date(Date.UTC(selectedYear, selectedMonth, 1));

    // Aggregate transaction data
    const result = await transactionModel.aggregate([
      {
        $match: {
          createdAt: {
            $gte: startDate,
            $lt: endDate,
          },
        },
      },

      // Unwind transaction items
      {
        $unwind: "$items",
      },

      // Group by Store and Material Type
      {
        $group: {
          _id: {
            storeId: "$store.storeId",
            storeName: "$store.storeName",
            materialType: "$items.materialType",
          },

          totalWeight: {
            $sum: "$items.weight",
          },
        },
      },

      // Format output
      {
        $project: {
          _id: 0,

          Year: {
            $literal: selectedYear,
          },

          Month: {
            $literal: selectedMonth,
          },

          Site: {
            $concat: ["$_id.storeId", " - ", "$_id.storeName", " - INDIA"],
          },

          "Waste Activity Data": "$_id.materialType",

          "Data Type": {
            $literal: "Real",
          },

          Unit: {
            $literal: "kg",
          },

          Value: "$totalWeight",

          Notes: {
            $literal: "",
          },
        },
      },

      {
        $sort: {
          Site: 1,
          "Waste Activity Data": 1,
        },
      },
    ]);

    return res.status(200).json({
      success: true,
      count: result.length,
      data: result,
    });
  } catch (error) {
    console.error("Metrio Format Data Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to generate Metrio format data",
      error: error.message,
    });
  }
};
