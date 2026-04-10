const fs = require('fs');
const path = require('path');

async function run() {
  try {
    // 1. Export Excel to get a valid file buffer
    console.log('Fetching /api/export...');
    const exportRes = await fetch('http://localhost:3001/api/export');
    if (!exportRes.ok) throw new Error('Export failed: ' + exportRes.status);
    const buffer = await exportRes.arrayBuffer();
    
    // Save locally
    const testFile = path.resolve(__dirname, 'test_export.xlsx');
    fs.writeFileSync(testFile, Buffer.from(buffer));
    console.log('Exported to', testFile);
    
    // 2. Import Excel
    console.log('Uploading back to /api/import...');
    const FormData = require('form-data');
    const form = new FormData();
    form.append('file', fs.createReadStream(testFile));
    
    const importRes = await fetch('http://localhost:3001/api/import', {
      method: 'POST',
      headers: {
        'x-admin-password': 'DQA_ADMIN_2026', // Add password for test
        ...form.getHeaders() // NEED THIS FOR NODE-FETCH / FORM-DATA
      },
      body: form
    });
    
    const importBody = await importRes.text();
    console.log('Import Status:', importRes.status);
    console.log('Import Body:', importBody);

  } catch (err) {
    console.error('Test crashed:', err);
  }
}

run();
