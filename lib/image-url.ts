export const imageUrl = (cloudName: string, publicId: string) =>
  `https://res.cloudinary.com/${cloudName}/image/upload/${publicId}`;
