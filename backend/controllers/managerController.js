import managerModel from "../models/managerModel.js";
import storeModel from "../models/storeModel.js";
import vendorModel from "../models/vendorModel.js";

// Get All Managers --> For Admin --
export const getAllManagers = async (req, res) => {
  try {
    const page = Math.max(parseInt(req.query.page) || 1, 1);
    const limit = Math.max(parseInt(req.query.limit) || 10, 1);
    const search = req.query.search?.trim() || "";
    const skip = (page - 1) * limit;

    // Escape special regex characters so search is treated literally
    const escapedSearch = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

    const searchFilter = search
      ? {
        $or: [
          { name: { $regex: escapedSearch, $options: "i" } },
          { email: { $regex: escapedSearch, $options: "i" } },
          { storeId: { $regex: escapedSearch, $options: "i" } },
          { role: { $regex: escapedSearch, $options: "i" } },
        ],
      }
      : {};

    const [managerStats, totalCount] = await Promise.all([
      managerModel.aggregate([
        { $match: searchFilter },

        { $sort: { createdAt: -1 } },
        { $skip: skip },
        { $limit: limit },

        {
          $lookup: {
            from: "stores",
            localField: "storeId",
            foreignField: "storeId",
            as: "storeDetails",
          },
        },

        {
          $addFields: {
            matchedStore: { $arrayElemAt: ["$storeDetails", 0] },
          },
        },

        {
          $project: {
            _id: 1,
            storeId: 1,
            name: 1,
            email: 1,
            role: 1,
            isApproved: 1,
            createdAt: 1,
            updatedAt: 1,
            storeName: {
              $ifNull: ["$matchedStore.name", "Unknown Store"],
            },
            storeLocation: {
              $ifNull: ["$matchedStore.storeLocation", ""],
            },
          },
        },
      ]),

      managerModel.countDocuments(searchFilter),
    ]);

    return res.status(200).json({
      success: true,
      count: totalCount,
      managers: managerStats,
      page,
      hasMore: skip + managerStats.length < totalCount,
    });
  } catch (error) {
    console.error("Error in getAllManagers Controller:", error);
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
    });
  }
};

export const getManagerProfile = async (req, res) => {
  try {
    const manager = req.manager;
    const store = req.store;

    const managerData = await managerModel.findById(manager._id).select("-password -__v").lean();

    if (!managerData) {
      return res.status(404).json({ success: false, message: "Manager not found." });
    }

    const vendorName = await vendorModel.findOne({ _id: managerData.vendor }).select("name").lean();

    if (!vendorName) {
      return res.status(404).json({ success: false, message: "Vendor not found." });
    }

    return res.json({ success: true, manager, store, vendorName: vendorName.name });
  } catch (error) {
    console.log("Error in getManagerProfile Controller:", error);
    return res.json({ success: false, message: "Internal Server Error" });
  }
};

// Get Managers of a Particular Store
export const getParticularStoreManagers = async (req, res) => {
  try {
    const { storeId } = req.params;

    if (!storeId) {
      return res.status(400).json({
        success: false,
        message: "storeId is required.",
      });
    }

    const [managers, store] = await Promise.all([
      managerModel
        .find({ storeId })
        .select("name email storeId role vendor")
        .lean(),

      storeModel
        .findOne({ storeId })
        .select("name storeLocation")
        .lean()
    ]);

    // If the store itself doesn't exist, terminate early to keep data clean
    if (!store) {
      return res.status(404).json({
        success: false,
        message: "Store profile data not found",
      });
    }

    // Map the pre-fetched metadata strings onto the managers array cleanly in memory
    const managersWithStore = managers.map((m) => ({
      ...m,
      storeName: store.name || "Unknown Store",
      storeLocation: store.storeLocation || "N/A",
    }));

    return res.status(200).json({
      success: true,
      count: managersWithStore.length,
      managers: managersWithStore,
    });

  } catch (error) {
    console.error("Error in getParticularStoreManagers:", error);
    return res.status(500).json({
      success: false,
      message: "Internal Server Error"
    });
  }
};

// Delete Manager --> By their respective stores
export const deleteParticularStoreManagers = async (req, res) => {
  try {
    const { storeId, managerId } = req.params;

    if (!storeId || !managerId) {
      return res.status(400).json({
        success: false,
        message: "StoreId and ManagerId are required.",
      });
    }

    // Check whether store exists
    const store = await storeModel.findOne({ storeId }).select("_id").lean();

    if (!store) {
      return res.status(404).json({
        success: false,
        message: "StoreId not found.",
      });
    }

    // Find and delete the manager belonging to this store
    const deletedManager = await managerModel.findOneAndDelete({
      _id: managerId,
      storeId,
    });

    if (!deletedManager) {
      return res.status(404).json({
        success: false,
        message: "No manager found for the provided StoreId and ManagerId.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Manager deleted successfully!",
    });

  } catch (error) {
    console.error("Error in deleteParticularStoreManagers:", error);

    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
    });
  }
};

// Delete Manager --> For Admin --
export const deleteManager = async (req, res) => {
  try {
    const { managerId } = req.params;

    if (!managerId) {
      return res.status(400).json({
        success: false,
        message: "ManagerId is required",
      });
    }

    const manager = await managerModel.findByIdAndDelete(managerId).select("_id").lean();

    if (!manager) {
      return res.status(404).json({
        success: false,
        message: "Manager not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Manager deleted successfully!",
    });
  } catch (error) {
    console.error("Error in deleteManager controller: ", error);
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
    });
  }
};
