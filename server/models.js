import mongoose from 'mongoose';

const keyFeatureSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    expected: { type: String, required: true },
    technique: { type: String, default: '' },
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['buyer', 'artisan', 'expert', 'admin'], default: 'buyer' },
    favorites: { type: [String], default: [] },
  },
  { timestamps: true }
);

const craftSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true },
    state: { type: String, required: true, index: true },
    district: { type: String, required: true },
    giStatus: { type: String, default: 'Registered' },
    giYear: { type: Number, required: true },
    giNumber: { type: String, required: true },
    type: { type: String, required: true, index: true },
    description: { type: String, required: true },
    keyFeatures: { type: [keyFeatureSchema], default: [] },
    imageUrl: { type: String, required: true },
    registrySource: { type: String, required: true },
  },
  { timestamps: true }
);

const scanSchema = new mongoose.Schema(
  {
    certificateCode: { type: String, required: true, unique: true, index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    craftId: { type: String, required: true, index: true },
    craftName: { type: String, required: true },
    giNumber: { type: String, required: true },
    registeredYear: { type: Number, required: true },
    district: { type: String, default: '' },
    state: { type: String, default: '' },
    uploadedImageUrl: { type: String, default: null },
    macroImageUrl: { type: String, default: null },
    giTagImageUrl: { type: String, default: null },
    uploadedFileName: { type: String, default: null },
    claimedDistrict: { type: String, default: null },
    enteredGiTag: { type: String, default: null },
    quotedPrice: { type: Number, default: null },
    analysisEngine: { type: String, default: 'Crafty Visual Check' },
    overallScore: { type: Number, required: true },
    weaveScore: { type: Number, default: 0 },
    motifScore: { type: Number, default: 0 },
    colorScore: { type: Number, required: true },
    giScore: { type: Number, required: true },
    verdict: { type: String, required: true },
    paletteLabel: { type: String, required: true },
    report: { type: mongoose.Schema.Types.Mixed, required: true },
    reviewStatus: {
      type: String,
      enum: ['none', 'escalated', 'expert_verified', 'expert_flagged'],
      default: 'none',
      index: true,
    },
    escalationNotes: { type: String, default: '' },
    sellerReference: { type: String, default: '' },
    expertNotes: { type: String, default: '' },
    reviewedBy: { type: String, default: '' },
    reviewedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

const artisanSchema = new mongoose.Schema(
  {
    guildName: { type: String, required: true, trim: true },
    craftId: { type: String, required: true, index: true },
    craftName: { type: String, required: true },
    state: { type: String, required: true, index: true },
    district: { type: String, required: true },
    giAuthorizedNo: { type: String, required: true },
    workshopAddress: { type: String, required: true },
    contactEmail: { type: String, default: '' },
    specialties: { type: [String], default: [] },
    productImageUrl: { type: String, default: '' },
    verificationStatus: {
      type: String,
      enum: ['approved', 'pending', 'rejected'],
      default: 'pending',
      index: true,
    },
    reviewNotes: { type: String, default: '' },
    submittedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

export const UserModel = mongoose.models.User || mongoose.model('User', userSchema);
export const CraftModel = mongoose.models.Craft || mongoose.model('Craft', craftSchema);
export const ScanModel = mongoose.models.Scan || mongoose.model('Scan', scanSchema);
export const ArtisanModel = mongoose.models.Artisan || mongoose.model('Artisan', artisanSchema);
