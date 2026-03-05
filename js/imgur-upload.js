// js/imgur-upload.js

const IMGUR_CLIENT_ID = 'YOUR_IMGUR_CLIENT_ID_HERE';  // ← replace

export async function uploadToImgur(file) {
  if (!file) return null;

  const formData = new FormData();
  formData.append('image', file);

  try {
    const response = await fetch('https://api.imgur.com/3/image', {
      method: 'POST',
      headers: {
        'Authorization': `Client-ID ${IMGUR_CLIENT_ID}`
      },
      body: formData
    });

    const data = await response.json();

    if (data.success && data.data?.link) {
      return data.data.link;  // permanent Imgur URL
    } else {
      throw new Error(data.data?.error || 'Imgur upload failed');
    }
  } catch (err) {
    console.error('Imgur error:', err);
    throw err;
  }
}
