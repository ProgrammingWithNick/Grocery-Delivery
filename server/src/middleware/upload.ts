import { Request, Response, NextFunction } from "express";
import multer from "multer";

// Keep the file in memory, then send it to Cloudinary (nothing is saved on disk)
const multerUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB
  fileFilter: (_req, file, cb) => {
    if (/^image\/(jpeg|png|webp)$/.test(file.mimetype)) cb(null, true);
    else cb(new Error("Only JPG, PNG or WEBP images are allowed"));
  },
});

// Field name in the form must be "image".
// This wrapper turns multer errors into a clean 400 response.
export const uploadImage = (req: Request, res: Response, next: NextFunction) => {
  multerUpload.single("image")(req, res, (err: any) => {
    if (!err) return next();
    const message =
      err.code === "LIMIT_FILE_SIZE" ? "Image must be 5 MB or smaller" : err.message || "Upload failed";
    res.status(400).json({ message });
  });
};