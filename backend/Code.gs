/** @OnlyCurrentDoc */
/**
 * Receives survey answers and stores them in the Google Sheet this script is bound to.
 * Sheets are created on the first answer: "Respuestas" (one row per person)
 * and "Resumen" (votes per variant, and why people disliked them all).
 */
const QUESTIONS = ['mandoble-lobby', 'mandoble-pelea', 'martillo-lobby', 'martillo-pelea'];
// Keys are the source folders. Names carry no letter, because players see their own A-E order.
const VARIANTS = {
  A: 'Original', B: 'Intermedio', C: 'Avanzado',
  D: 'Super avanzado', E: 'Ultra avanzado', none: 'Me da igual',
};
// Keys must match REASONS in app.js.
const REASONS = {
  busy: 'Demasiado recargadas', plain: 'Les falta detalle', colors: 'No me gustan los colores',
  shape: 'No me gusta la forma', unreadable: 'No se distinguen bien en pelea', style: 'No va con el estilo del juego',
};
// Opinion on the eclipse effect. Keys must match EFFECTS in app.js.
const EFFECTS = { love: 'Me encanta', fine: 'Está bien', much: 'Es demasiado', bad: 'No me gusta' };
const HEADERS = ['Fecha', 'ID', 'Nombre', ...QUESTIONS, 'Ninguna le gustó', 'Motivos', 'Comentario', 'Orden mostrado', 'Efecto de eclipse'];

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    const row = toRow(JSON.parse(e.postData.contents));
    lock.waitLock(20000);
    const book = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = book.getSheetByName('Respuestas') || createAnswers(book);
    // A retry after a lost reply carries the same id: accept it without a second row.
    const ids = sheet.getRange(1, 2, sheet.getLastRow(), 1).getValues();
    if (!ids.some((cell) => cell[0] === row[1])) {
      sheet.appendRow(row);
      SpreadsheetApp.flush();
      updateSummary(book, sheet);
    }
    return reply({ ok: true });
  } catch (error) {
    console.error(error);
    return reply({ ok: false, error: String(error.message || error) });
  } finally {
    lock.releaseLock();
  }
}

function toRow(data) {
  if (!/^[0-9a-f]{32}$/.test(data.id)) throw new Error('Invalid id');
  if (!/^(?!.*(.).*\1)[A-E]{5}$/.test(data.order)) throw new Error('Invalid order');
  const answers = QUESTIONS.map((question) => {
    const answer = (data.answers || {})[question];
    if (!Object.prototype.hasOwnProperty.call(VARIANTS, answer)) throw new Error('Invalid answer: ' + question);
    return VARIANTS[answer];
  });
  const name = String(data.name || '').trim().slice(0, 40);
  if (!name) throw new Error('Missing name');
  if (!Object.prototype.hasOwnProperty.call(EFFECTS, data.effect)) throw new Error('Invalid effect');
  const reasons = (data.dislikesAll === true && Array.isArray(data.reasons) ? data.reasons : [])
    .filter((key, i, all) => Object.prototype.hasOwnProperty.call(REASONS, key) && all.indexOf(key) === i)
    .map((key) => REASONS[key]);
  const comment = String(data.comment || '').slice(0, 1000);
  // The leading "id-" and apostrophe keep Sheets from reading input as numbers or formulas.
  const shown = data.order.split('').map((key, i) => 'ABCDE'[i] + ' = ' + VARIANTS[key]).join(', ');
  return [new Date(), 'id-' + data.id, "'" + name, ...answers,
    data.dislikesAll === true ? 'Sí' : 'No', reasons.join(', '), comment ? "'" + comment : '', shown, EFFECTS[data.effect]];
}

function createAnswers(book) {
  const sheet = book.insertSheet('Respuestas');
  sheet.appendRow(HEADERS);
  sheet.setFrozenRows(1);
  return sheet;
}

function updateSummary(book, answers) {
  const rows = answers.getRange(2, 4, answers.getLastRow() - 1, QUESTIONS.length + 2).getValues();
  const table = [['Variante', ...QUESTIONS, 'Total']];
  Object.values(VARIANTS).forEach((name) => {
    const counts = QUESTIONS.map((_, column) => rows.filter((row) => row[column] === name).length);
    table.push([name, ...counts, counts.reduce((sum, count) => sum + count, 0)]);
  });
  const pad = (label, count) => [label, count, ...Array(QUESTIONS.length).fill('')];
  const unhappy = rows.filter((row) => row[QUESTIONS.length] === 'Sí');
  table.push(pad('', ''), pad('Personas', rows.length), pad('Ninguna les gustó del todo', unhappy.length));
  Object.values(REASONS).forEach((reason) => {
    table.push(pad('Motivo: ' + reason, unhappy.filter((row) => row[QUESTIONS.length + 1].split(', ').includes(reason)).length));
  });
  const effects = answers.getRange(2, HEADERS.length, answers.getLastRow() - 1, 1).getValues();
  Object.values(EFFECTS).forEach((name) => {
    table.push(pad('Efecto de eclipse: ' + name, effects.filter((row) => row[0] === name).length));
  });
  const sheet = book.getSheetByName('Resumen') || book.insertSheet('Resumen');
  sheet.getRange(1, 1, table.length, table[0].length).setValues(table);
  sheet.setFrozenRows(1);
}

function reply(body) {
  return ContentService.createTextOutput(JSON.stringify(body)).setMimeType(ContentService.MimeType.JSON);
}
