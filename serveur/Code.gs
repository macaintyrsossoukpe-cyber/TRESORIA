/**
 * TRÉSORIA — Serveur des logiciels de gestion (TPE et affacturage)
 * Google Apps Script rattaché au classeur Google Sheets qui contient les données.
 * Les pages web sont hébergées sur GitHub Pages ; elles appellent ce serveur par son adresse /exec.
 */

var DUREE_SESSION = 30 * 24 * 3600 * 1000;   // 30 jours (millisecondes), prolongés à chaque utilisation
var ESSAIS_MAX = 5;                  // tentatives de connexion avant blocage de 15 minutes

/* ------------------------------------------------------------------ point d'entrée web */
function doGet() {
  return json_({ ok: true, service: 'TRÉSORIA', etat: 'opérationnel' });
}

function doPost(e) {
  try {
    var req = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    var API = { etatComptes: etatComptes, creerComptes: creerComptes, connexion: connexion, deconnexion: deconnexion,
                lireTout: lireTout, ecrire: ecrire, supprimer: supprimer, ecrireDoc: ecrireDoc };
    if (!Object.prototype.hasOwnProperty.call(API, req.fn)) throw new Error('Fonction inconnue.');
    var res = API[req.fn].apply(null, req.args || []);
    return json_({ ok: true, result: res === undefined ? null : res });
  } catch (err) {
    return json_({ ok: false, error: String((err && err.message) || err) });
  }
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

/* ------------------------------------------------------------------ installation (à exécuter une fois depuis l'éditeur) */
function installer() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw new Error('Ce script doit être ouvert depuis le classeur Google Sheets (Extensions > Apps Script).');
  PropertiesService.getScriptProperties().setProperty('SSID', ss.getId());
  ['clients', 'paiements', 'pieces', 'ecritures', 'echeances', 'adherents', 'debiteurs', 'dossiers', 'relances', 'config'].forEach(function (c) { feuille_(c); });
  var f1 = ss.getSheetByName('Feuille 1') || ss.getSheetByName('Sheet1');
  if (f1 && ss.getSheets().length > 1 && f1.getLastRow() === 0) ss.deleteSheet(f1);
  Logger.log('Installation terminée. Déployez maintenant le script comme application web.');
}

/** À exécuter depuis l'éditeur uniquement pour effacer les deux comptes (mot de passe perdu). */
function reinitialiserComptes() {
  var p = PropertiesService.getScriptProperties();
  p.deleteProperty('USERS');
  Object.keys(p.getProperties()).forEach(function (k) { if (k.indexOf('T_') === 0) p.deleteProperty(k); });
  Logger.log('Comptes effacés : la prochaine ouverture de l\'application proposera de les recréer.');
}

/* ------------------------------------------------------------------ comptes */
function etatComptes() {
  return { configure: !!PropertiesService.getScriptProperties().getProperty('USERS') };
}

function creerComptes(liste) {
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var p = PropertiesService.getScriptProperties();
    if (p.getProperty('USERS')) throw new Error('Les comptes existent déjà.');
    if (!liste || !liste.length) throw new Error('Aucun compte fourni.');
    var users = {};
    liste.forEach(function (u) {
      var login = String(u.login || '').trim().toLowerCase();
      if (!/^[a-z0-9._-]{3,30}$/.test(login)) throw new Error('Identifiant invalide : ' + login + ' (3 à 30 lettres, chiffres, points ou tirets).');
      if (String(u.mdp || '').length < 8) throw new Error('Le mot de passe de ' + login + ' doit compter au moins 8 caractères.');
      if (users[login]) throw new Error('Identifiant en double : ' + login);
      var sel = Utilities.getUuid();
      users[login] = { nom: String(u.nom || login).slice(0, 60), sel: sel, hash: hash_(sel, u.mdp) };
    });
    p.setProperty('USERS', JSON.stringify(users));
    return true;
  } finally { lock.releaseLock(); }
}

function connexion(login, mdp) {
  login = String(login || '').trim().toLowerCase();
  var cache = CacheService.getScriptCache();
  var cle = 'E_' + login, essais = Number(cache.get(cle) || 0);
  if (essais >= ESSAIS_MAX) throw new Error('Trop de tentatives : réessayez dans 15 minutes.');
  var users = JSON.parse(PropertiesService.getScriptProperties().getProperty('USERS') || '{}');
  var u = users[login];
  if (!u || hash_(u.sel, mdp) !== u.hash) {
    cache.put(cle, String(essais + 1), 900);
    throw new Error('Identifiant ou mot de passe incorrect.');
  }
  cache.remove(cle);
  var p = PropertiesService.getScriptProperties(), now = Date.now(), all = p.getProperties();
  Object.keys(all).forEach(function (k) {             // purge des sessions expirées
    if (k.indexOf('T_') === 0) { try { if (JSON.parse(all[k]).exp < now) p.deleteProperty(k); } catch (e) { p.deleteProperty(k); } }
  });
  var token = Utilities.getUuid() + Utilities.getUuid();
  p.setProperty('T_' + token, JSON.stringify({ login: login, nom: u.nom, exp: now + DUREE_SESSION }));
  return { token: token, nom: u.nom };
}

function deconnexion(token) { PropertiesService.getScriptProperties().deleteProperty('T_' + token); return true; }

function verif_(token) {
  var p = PropertiesService.getScriptProperties();
  var v = token && p.getProperty('T_' + token);
  if (!v) throw new Error('AUTH');
  var s = JSON.parse(v), now = Date.now();
  if (s.exp < now) { p.deleteProperty('T_' + token); throw new Error('AUTH'); }
  if (s.exp - now < DUREE_SESSION - 24 * 3600 * 1000) { s.exp = now + DUREE_SESSION; p.setProperty('T_' + token, JSON.stringify(s)); }
  return s;
}

function hash_(sel, mdp) {
  var h = sel + '|' + mdp;
  for (var i = 0; i < 300; i++) {
    h = Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, h + sel, Utilities.Charset.UTF_8));
  }
  return h;
}

/* ------------------------------------------------------------------ données
   Chaque registre est une feuille : ligne 1 = libellés lisibles, ligne 2 (masquée) = clés techniques,
   colonnes A à D = identifiant, enregistrement complet (JSON), date de mise à jour, auteur.
   L'application lit uniquement la colonne B ; les colonnes suivantes servent à la consultation. */
var SYS = ['_id', '_json', '_maj', '_par'];
var SYS_LIB = ['Identifiant', 'Données (ne pas modifier)', 'Mis à jour le', 'Par'];

function ss_() {
  var id = PropertiesService.getScriptProperties().getProperty('SSID');
  if (id) return SpreadsheetApp.openById(id);
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw new Error('Installation incomplète : exécutez la fonction « installer » depuis l\'éditeur.');
  return ss;
}

function feuille_(c) {
  if (!/^[a-z_]{2,30}$/.test(c)) throw new Error('Registre inconnu.');
  var ss = ss_(), sh = ss.getSheetByName(c);
  if (!sh) {
    sh = ss.insertSheet(c);
    sh.getRange(1, 1, 2, SYS.length).setValues([SYS_LIB, SYS]);
    sh.getRange(1, 1, 1, SYS.length).setFontWeight('bold').setBackground('#1e4d1e').setFontColor('#ffffff');
    sh.setFrozenRows(2); sh.hideRows(2); sh.setColumnWidth(2, 80);
  }
  return sh;
}

function ligne_(sh, id) {
  if (sh.getLastRow() < 3) return 0;
  var r = sh.getRange(3, 1, sh.getLastRow() - 2, 1).createTextFinder(String(id)).matchEntireCell(true).findNext();
  return r ? r.getRow() : 0;
}

function lireTout(token, collections, docs) {
  verif_(token);
  var ss = ss_(), out = { data: {}, docs: {} };
  (collections || []).forEach(function (c) {
    var sh = ss.getSheetByName(c); out.data[c] = [];
    if (!sh || sh.getLastRow() < 3) return;
    sh.getRange(3, 1, sh.getLastRow() - 2, 2).getValues().forEach(function (r) {
      if (!r[0]) return;
      try { var o = JSON.parse(r[1] || '{}'); o._id = String(r[0]); out.data[c].push(o); } catch (e) {}
    });
  });
  (docs || []).forEach(function (p) {
    var x = String(p).split('/'), sh = ss.getSheetByName(x[0]), n = sh ? ligne_(sh, x[1]) : 0;
    out.docs[p] = n ? JSON.parse(sh.getRange(n, 2).getValue() || 'null') : null;
  });
  return JSON.stringify(out);
}

function ecrire(token, c, id, obj, libelles) {
  var u = verif_(token);
  if (!/^[A-Za-z0-9_-]{1,40}$/.test(String(id))) throw new Error('Identifiant d\'enregistrement invalide.');
  var json = JSON.stringify(obj || {});
  if (json.length > 45000) throw new Error('Enregistrement trop volumineux.');
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var sh = feuille_(c), cles = sh.getRange(2, 1, 1, sh.getLastColumn()).getValues()[0];
    Object.keys(obj || {}).forEach(function (k) {
      if (k.charAt(0) === '_' || cles.indexOf(k) >= 0) return;
      cles.push(k); var col = cles.length;
      sh.getRange(1, col).setValue(securise_((libelles && libelles[k]) || k)).setFontWeight('bold').setBackground('#1e4d1e').setFontColor('#ffffff');
      sh.getRange(2, col).setValue(k);
    });
    var ligne = cles.map(function (k, i) {
      if (i === 0) return String(id);
      if (i === 1) return json;
      if (i === 2) return Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm');
      if (i === 3) return u.nom;
      var v = obj[k]; return (typeof v === 'number') ? v : securise_(v == null ? '' : v);
    });
    var n = ligne_(sh, id) || sh.getLastRow() + 1;
    var rg = sh.getRange(n, 1, 1, ligne.length);
    rg.setNumberFormat('@');
    rg.setValues([ligne]);
    return true;
  } finally { lock.releaseLock(); }
}

function supprimer(token, c, id) {
  verif_(token);
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var sh = feuille_(c), n = ligne_(sh, id);
    if (n) sh.deleteRow(n);
    return true;
  } finally { lock.releaseLock(); }
}

function ecrireDoc(token, chemin, obj) {
  var x = String(chemin).split('/');
  return ecrire(token, x[0], x[1], obj, null);
}

/* Empêche qu'un texte saisi soit interprété comme une formule dans le classeur. */
function securise_(v) {
  v = String(v);
  return /^[=+\-@]/.test(v) ? "'" + v : v;
}
