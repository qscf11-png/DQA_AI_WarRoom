import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataFile = path.join(__dirname, 'data.json');

let migratedCount = 0;

try {
  const rawData = fs.readFileSync(dataFile, 'utf8');
  const data = JSON.parse(rawData);

  Object.values(data).forEach(dept => {
    dept.tasks.forEach(task => {
      if (task.roi_analysis && task.roi_analysis.time_saved !== undefined) {
        // Translate format
        task.roi_analysis.benefit_time = task.roi_analysis.time_saved;
        task.roi_analysis.benefit_manpower = "N/A";
        task.roi_analysis.benefit_cost = "N/A";
        
        // Remove old deprecated prop
        delete task.roi_analysis.time_saved;
        migratedCount++;
      }
    });
  });

  if (migratedCount > 0) {
    fs.writeFileSync(dataFile, JSON.stringify(data, null, 2), 'utf8');
    console.log(`✅ Successfully migrated ${migratedCount} tasks to the new 3-tier ROI structure.`);
  } else {
    console.log('ℹ️ No tasks needed migration. Data is already up to date.');
  }

} catch (error) {
  console.error('❌ Migration failed:', error);
}
