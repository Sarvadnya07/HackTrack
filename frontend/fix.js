const fs = require('fs');
const path = require('path');

function walk(dir) {
  let results = [];
  const list = fs.readdirSync(dir);
  list.forEach(file => {
    file = path.join(dir, file);
    const stat = fs.statSync(file);
    if (stat && stat.isDirectory()) {
      results = results.concat(walk(file));
    } else {
      if (file.endsWith('page.tsx')) results.push(file);
    }
  });
  return results;
}

const files = walk('c:/Users/ASUS/Desktop/STUDY/PROJECTS/HackTrack/frontend/src/app/(app)');

files.forEach(file => {
  let content = fs.readFileSync(file, 'utf8');
  let changed = false;
  
  if (content.includes('<PortalLayout>')) {
    content = content.replace(/<PortalLayout>/g, '<>');
    content = content.replace(/<\/PortalLayout>/g, '</>');
    // Remove the import statement
    content = content.replace(/import PortalLayout from ["']@\/components\/PortalLayout["'];\r?\n?/g, '');
    changed = true;
  }
  
  if (changed) {
    fs.writeFileSync(file, content, 'utf8');
    console.log('Fixed ' + file);
  }
});
