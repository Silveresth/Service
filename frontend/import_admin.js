const fs = require('fs');
const files = [
  'AdminAllComptes.jsx', 'AdminAllKYC.jsx', 'AdminAllLitiges.jsx', 'AdminAllPaiements.jsx', 
  'AdminAllRetraits.jsx', 'AdminAllSignalements.jsx', 'AdminAllCategories.jsx', 'AdminEvaluations.jsx', 
  'AdminAllReservations.jsx', 'AteliersCRUD.jsx', 'CategoriesCRUD.jsx', 'EvaluationsCRUD.jsx', 
  'PrestatairesCRUD.jsx', 'ReservationsCRUD.jsx', 'ServicesCRUD.jsx'
];
files.forEach(f => {
  const p = 'C:/Service/frontend/src/pages/admin/' + f;
  if (fs.existsSync(p)) {
    let c = fs.readFileSync(p, 'utf8');
    if (!c.includes("import '../../styles/admin.css'")) {
      fs.writeFileSync(p, "import '../../styles/admin.css';\n" + c);
      console.log('Fixed ' + f);
    }
  }
});
