import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  deveFazerBackup,
  montarBackup,
  chavesParaPodar,
  nomeArquivo,
} from '../docs/backup-automatico-logica.mjs';

test('sem backup anterior, faz backup', () => {
  assert.equal(deveFazerBackup(null, Date.now()), true);
  assert.equal(deveFazerBackup('data-invalida', Date.now()), true);
});

test('backup de menos de 24h não repete; com 24h repete', () => {
  const agora = Date.parse('2026-12-24T12:00:00Z');
  assert.equal(deveFazerBackup('2026-12-24T00:00:00Z', agora), false);
  assert.equal(deveFazerBackup('2026-12-23T12:00:00Z', agora), true);
});

test('montarBackup soma registros e ignora tabela ausente', () => {
  const b = montarBackup(
    { clients: [{ id: 1 }, { id: 2 }], servers: [{ id: 9 }] },
    '2026-12-24T12:00:00.000Z',
  );
  assert.equal(b.total_registros, 3);
  assert.deepEqual(b.tabelas.expenses, []);
  assert.equal(b.app, 'GestorPro');
});

test('poda mantém só as 7 cópias mais novas', () => {
  const chaves = Array.from({ length: 10 }, (_, i) => `2026-12-${String(i + 1).padStart(2, '0')}`);
  assert.deepEqual(chavesParaPodar(chaves), chaves.slice(0, 3));
  assert.deepEqual(chavesParaPodar(chaves.slice(0, 5)), []);
});

test('nome do arquivo usa a data', () => {
  assert.equal(nomeArquivo('2026-12-24T12:00:00.000Z'), 'gestorpro-backup-2026-12-24.json');
});
