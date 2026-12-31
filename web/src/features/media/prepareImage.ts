const LONGEST_SIDE = 1600;
const SMALL_ENOUGH = 400_000;

export interface ImagePlan {
  width: number;
  height: number;
  /** The format to redraw into. Null sends the file as it is. */
  type: string | null;
}

/**
 * Phone photos weigh several MB and say where they were taken: redrawing drops both.
 * PNG and GIF rarely carry a place, so small PNG and any GIF (it may move) pass through.
 */
export function planImage(
  file: { type: string; size: number },
  natural: { width: number; height: number },
): ImagePlan {
  if (file.type === 'image/gif') {
    return { ...natural, type: null };
  }

  const scale = Math.min(1, LONGEST_SIDE / Math.max(natural.width, natural.height));

  const size = {
    width: Math.round(natural.width * scale),
    height: Math.round(natural.height * scale),
  };

  if (file.type === 'image/png' && scale === 1 && file.size < SMALL_ENOUGH) {
    return { ...size, type: null };
  }

  const keepsTransparency = ['image/png', 'image/webp', 'image/svg+xml'].includes(file.type);

  return { ...size, type: keepsTransparency ? 'image/webp' : 'image/jpeg' };
}

/** The browser applies the rotation in EXIF when it decodes, so the redrawn picture stands upright. */
export async function prepareImage(file: File): Promise<Blob> {
  const url = URL.createObjectURL(file);

  try {
    const image = new Image();

    image.src = url;
    await image.decode();
    const plan = planImage(file, { width: image.naturalWidth, height: image.naturalHeight });

    if (!plan.width || !plan.height) {
      throw new Error('Image has no size');
    }

    if (!plan.type) {
      return file;
    }

    const canvas = document.createElement('canvas');

    canvas.width = plan.width;
    canvas.height = plan.height;
    canvas.getContext('2d')!.drawImage(image, 0, 0, plan.width, plan.height);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, plan.type!, 0.85),
    );

    // Never fall back to the original: it may still carry the place
    if (!blob) {
      throw new Error('Could not redraw the image');
    }

    return blob;
  } finally {
    URL.revokeObjectURL(url);
  }
}
