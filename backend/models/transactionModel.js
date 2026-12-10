
import mongoose from "mongoose";

// Sub-schema for items
const itemSchema = new mongoose.Schema(
  {
    itemNo: {
      type: Number,
      required: true,
    },

    materialType: {
      type: String,
      required: true,
      trim: true,
    },

    materialRate: {
      type: Number,
      required: true,
    },

    image: {
      type: String,
    },

    weight: {
      type: Number,
      required: true,
    },

    hsn: {
      type: String,
      required: true,
      trim: true,
    },

    gst: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
    },

    // AI extracted weight
    aiWeight: {
      type: Number,
      default: null,
    },

    weightSource: {
      type: String,
      enum: ["manually", "system"],
      required: true,
    },

    // Item totals
    withoutGSTtotal: {
      type: Number,
      default: 0,
    },

    withGSTtotal: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
    _id: false,
  }
);

// Reusable grand total schema
const grandTotalSchema = new mongoose.Schema(
  {
    total: {
      type: Number,
      required: true,
      default: 0,
    },

    receivable: {
      type: Number,
      required: true,
      default: 0,
    },

    payable: {
      type: Number,
      required: true,
      default: 0,
    },

    net: {
      type: Number,
      required: true,
      default: 0,
    },
  },
  {
    _id: false,
  }
);

const transactionSchema = new mongoose.Schema(
  {
    transactionId: {
      type: String,
      required: true,
      unique: true,
    },

    managerName: {
      type: String,
      required: true,
    },

    vendorName: {
      type: String,
      required: true,
    },

    calibration: {
      image: {
        type: String,
      },
      error: {
        type: Number,
      },
    },

    store: {
      storeId: {
        type: String,
        required: true,
      },
      storeName: {
        type: String,
        required: true,
      },
      storeLocation: {
        type: String,
        required: true,
      },
      storeState: {
        type: String,
        required: true,
      },
    },

    materialRateId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      ref: "materialRate",
    },

    items: [itemSchema],

    // Grand totals
    grandTotal: {
      withoutGST: {
        type: grandTotalSchema,
        default: () => ({}),
      },

      withGSTtotal: {
        type: grandTotalSchema,
        default: () => ({}),
      },
    },

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      refPath: "creatorModel",
    },

    creatorModel: {
      type: String,
      required: true,
      enum: ["store", "manager"],
    },
  },
  {
    timestamps: true,
  }
);

// Indexes
transactionSchema.index({
  "store.storeId": 1,
  vendorName: 1,
});

transactionSchema.index({
  vendorName: 1,
});

transactionSchema.index({
  "store.storeId": 1,
  createdAt: 1,
});

transactionSchema.index({
  createdAt: -1,
});

const transactionModel =
  mongoose.models.transaction ||
  mongoose.model("transaction", transactionSchema);

export default transactionModel;
