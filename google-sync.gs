/*
 * BodySport Food-Train · sincronización entre dispositivos.
 * Va en un proyecto de Google Apps Script de la cuenta de Body Sport.
 * Los datos quedan en la carpeta "BodySport Food-Train (datos)" de vuestro Drive.
 * La clave de abajo la pone la propia app al copiar el programa: no la compartas.
 */
var CLAVE = '__CLAVE__';
var CARPETA = 'BodySport Food-Train (datos)';

function doGet() { return salida({ ok: true, app: 'bodysporttrain-sync' }); }

/* Ejecutar una vez desde el editor para dar permiso de Drive. */
function preparar() { carpeta(); }

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    var q = JSON.parse(e.postData.contents);
    lock.waitLock(20000);
    if (q.a === 'alta') return salida(alta(q.d));
    if (CLAVE.length < 24 || CLAVE.indexOf('__') === 0 || q.k !== CLAVE) return salida({ ok: false, e: 'clave' });
    if (q.a === 'pull') {
      var v = version('datos');
      return salida({ ok: true, v: v, data: q.v === v ? null : leer('datos.json'), altas: altas(),
        hist: { dietas: version('dietas'), entrenos: version('entrenos') } });
    }
    if (q.a === 'push') {
      var actual = version('datos');
      if (q.v !== actual) return salida({ ok: false, e: 'conflicto' });
      escribir('datos.json', JSON.stringify(q.data));
      ponerVersion('datos', actual + 1);
      borrarAltas(q.quitar || []);
      return salida({ ok: true, v: actual + 1 });
    }
    if (q.a === 'hist' && (q.n === 'dietas' || q.n === 'entrenos')) {
      var fichero = 'historial-' + q.n + '.json';
      if (q.data) { escribir(fichero, JSON.stringify(q.data)); ponerVersion(q.n, version(q.n) + 1); return salida({ ok: true, v: version(q.n) }); }
      return salida({ ok: true, v: version(q.n), data: leer(fichero) });
    }
    return salida({ ok: false, e: 'orden' });
  } catch (err) {
    return salida({ ok: false, e: String(err) });
  } finally {
    lock.releaseLock();
  }
}

/* Fichas del formulario: se pueden dejar sin clave, pero no leer. */
function alta(d) {
  if (!d || typeof d.n !== 'string' || !d.n.trim() || JSON.stringify(d).length > 12000) return { ok: false, e: 'ficha' };
  if (altas().length >= 200) return { ok: false, e: 'lleno' };
  carpeta().createFile('alta-' + Utilities.getUuid() + '.json', JSON.stringify(d), 'application/json');
  return { ok: true };
}
function altas() {
  var out = [], it = carpeta().getFiles();
  while (it.hasNext()) {
    var f = it.next(), m = /^alta-(.+)\.json$/.exec(f.getName());
    if (m) out.push({ id: m[1], d: JSON.parse(f.getBlob().getDataAsString()) });
  }
  return out;
}
function borrarAltas(ids) {
  ids.forEach(function (id) {
    var it = carpeta().getFilesByName('alta-' + id + '.json');
    while (it.hasNext()) it.next().setTrashed(true);
  });
}
function carpeta() {
  var it = DriveApp.getFoldersByName(CARPETA);
  return it.hasNext() ? it.next() : DriveApp.createFolder(CARPETA);
}
function leer(nombre) {
  var it = carpeta().getFilesByName(nombre);
  return it.hasNext() ? JSON.parse(it.next().getBlob().getDataAsString()) : null;
}
function escribir(nombre, texto) {
  var it = carpeta().getFilesByName(nombre);
  if (it.hasNext()) it.next().setContent(texto); else carpeta().createFile(nombre, texto, 'application/json');
}
function version(n) { return Number(PropertiesService.getScriptProperties().getProperty('v-' + n) || 0); }
function ponerVersion(n, v) { PropertiesService.getScriptProperties().setProperty('v-' + n, String(v)); }
function salida(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
