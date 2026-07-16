const fs = require('fs'); 
const path = require('path'); 
function walk(dir) { 
  let results = []; 
  const list = fs.readdirSync(dir); 
  list.forEach(file => { 
    file = path.resolve(dir, file); 
    const stat = fs.statSync(file); 
    if (stat && stat.isDirectory()) { 
      results = results.concat(walk(file)); 
    } else if (file.endsWith('.css') || file.endsWith('.jsx') || file.endsWith('.js')) { 
      results.push(file); 
    } 
  }); 
  return results; 
}; 
const files = walk('C:/Service/frontend/src'); 
files.forEach(f => { 
  let c = fs.readFileSync(f, 'utf8'); 
  let o = c; 
  c = c.replace(/['"]#64748b['"]/gi, "'var(--text-muted, #64748b)'"); 
  c = c.replace(/['"]#475569['"]/gi, "'var(--text-muted, #475569)'"); 
  c = c.replace(/['"]#334155['"]/gi, "'var(--text-dark, #334155)'"); 
  c = c.replace(/['"]#1e293b['"]/gi, "'var(--text-dark, #1e293b)'"); 
  c = c.replace(/['"]#0f172a['"]/gi, "'var(--text-dark, #0f172a)'"); 
  c = c.replace(/['"]#0c2340['"]/gi, "'var(--text-dark, #0c2340)'"); 
  if (c !== o) { 
    fs.writeFileSync(f, c); 
    console.log('Updated ' + f); 
  } 
});
