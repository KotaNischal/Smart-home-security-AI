import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const galleryDir = path.resolve(__dirname, '..', 'data', 'gallery');

const samplePeople = ['Rahul', 'Kiran', 'Priya', 'Arjun', 'Neha'];

samplePeople.forEach((person) => {
  const personDir = path.join(galleryDir, person);
  if (!fs.existsSync(personDir)) {
    fs.mkdirSync(personDir, { recursive: true });
  }

  // Create a sample SVG avatar file as PNG/SVG representation
  const sampleFilePath = path.join(personDir, `${person}_01.png`);
  if (!fs.existsSync(sampleFilePath)) {
    // Generate a simple valid placeholder image buffer (1x1 PNG or simple avatar)
    // 1x1 transparent PNG buffer
    const png1x1 = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
      'base64'
    );
    fs.writeFileSync(sampleFilePath, png1x1);
  }
});

console.log('[Gallery] Initialized sample family photo folders in:', galleryDir);
