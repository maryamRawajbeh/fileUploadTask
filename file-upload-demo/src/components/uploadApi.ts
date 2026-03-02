
export interface UploadResponse {
  url: string;
  name: string;
}

export async function uploadFile(file: File): Promise<UploadResponse> {
  return new Promise<UploadResponse>((resolve) => {
    setTimeout(() => {
      resolve({
        url: `https://example.com/uploads/${encodeURIComponent(file.name)}`,
        name: file.name,
      });
    }, 800);
  });
}