/**
 * The image as the converter should see it: turned upright as its EXIF orientation says, and on white where it was
 * transparent. A file the browser cannot read, or one over a limit, goes as it is, and the API says why it refuses it.
 */
export async function prepareImage(file: File): Promise<Blob> {
  if (!["image/png", "image/jpeg"].includes(file.type) || file.size > 10 * 1024 * 1024) return file;
  const image = await createImageBitmap(file, { imageOrientation: "from-image" }).catch(() => null);
  if (!image || image.width * image.height > 4_000_000) return file;
  const canvas = new OffscreenCanvas(image.width, image.height);
  const context = canvas.getContext("2d", { alpha: false })!;
  context.fillStyle = "white";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0);
  return canvas.convertToBlob({ type: file.type, quality: 0.95 });
}
