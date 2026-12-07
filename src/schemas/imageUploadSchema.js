import { z } from 'zod';

export const imageUploadSchema = z.object({
  file: z
    .instanceof(File)
    .refine(
      (file) => ['image/jpeg', 'image/png', 'image/webp'].includes(file.type),
      'Choose a JPG, PNG, or WEBP image.'
    )
    .refine((file) => file.size <= 10 * 1024 * 1024, 'Image must be smaller than 10 MB.'),
  craftId: z.string().min(1, 'Choose a craft category before analysing.'),
});
