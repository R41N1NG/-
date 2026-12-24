/**
 * @module      png_card_codec
 * @updated     2026-12-23 22:56
 * @status      active
 * @reason      零外部依赖实现 SillyTavern Spec V2 PNG 角色卡 tEXt(chara) 数据块读写与 CRC32 校验，让测试与发布卡直接自带立绘封面
 * @provides    { encodePngCard, decodePngCard }
 */
'use strict';

const assert = require('node:assert/strict');

// 标准 PNG 8 字节文件头签名（RFC 2083）
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]);

// 0xEDB88320 = IEEE 802.3 标准反向多项式，用于计算并核验 PNG Chunk 的 32 位 CRC
const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function _crc32(typeBuf, dataBuf) {
  let crc = 0xFFFFFFFF;
  for (let i = 0; i < typeBuf.length; i++) {
    crc = CRC32_TABLE[(crc ^ typeBuf[i]) & 0xFF] ^ (crc >>> 8);
  }
  for (let i = 0; i < dataBuf.length; i++) {
    crc = CRC32_TABLE[(crc ^ dataBuf[i]) & 0xFF] ^ (crc >>> 8);
  }
  return (crc ^ 0xFFFFFFFF) >>> 0;
}

function _buildChunk(typeStr, dataBuf) {
  const typeBuf = Buffer.from(typeStr, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(dataBuf.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(_crc32(typeBuf, dataBuf), 0);
  return Buffer.concat([lenBuf, typeBuf, dataBuf, crcBuf]);
}

function _readChunks(pngBuf) {
  assert.ok(Buffer.isBuffer(pngBuf) && pngBuf.length >= 20, 'PNG 缓冲区过短');
  assert.ok(pngBuf.subarray(0, 8).equals(PNG_SIGNATURE), '非合法 PNG 文件头签名');

  const chunks = [];
  let offset = 8;
  while (offset < pngBuf.length) {
    assert.ok(offset + 12 <= pngBuf.length, 'PNG 数据块头部截断');
    const length = pngBuf.readUInt32BE(offset);
    const typeBuf = pngBuf.subarray(offset + 4, offset + 8);
    const type = typeBuf.toString('ascii');
    const dataStart = offset + 8;
    const dataEnd = dataStart + length;
    assert.ok(dataEnd + 4 <= pngBuf.length, 'PNG 数据块内容越界: ' + type);

    const data = pngBuf.subarray(dataStart, dataEnd);
    const expectedCrc = pngBuf.readUInt32BE(dataEnd);
    const actualCrc = _crc32(typeBuf, data);
    assert.equal(actualCrc, expectedCrc, 'PNG 数据块 CRC32 校验失败: ' + type);

    chunks.push({ type, data });
    offset = dataEnd + 4;
    if (type === 'IEND') break;
  }
  assert.ok(chunks.length > 0 && chunks[chunks.length - 1].type === 'IEND', 'PNG 缺少 IEND 结束块');
  return chunks;
}

function _isCharaTextChunk(chunk) {
  if (chunk.type !== 'tEXt') return false;
  const nul = chunk.data.indexOf(0x00);
  if (nul <= 0) return false;
  const keyword = chunk.data.subarray(0, nul).toString('latin1');
  return keyword === 'chara' || keyword === 'ccv3';
}

/**
 * 将 Spec V2 角色卡 JSON 对象写入封面 PNG 的 tEXt(chara) 数据块（位于 IEND 之前，自动清理旧 chara 块）
 * @param {Buffer} coverPngBuffer 原始封面 PNG 字节
 * @param {Object} cardObject     Spec V2 角色卡对象
 * @returns {Buffer}              可直接导入 SillyTavern / TT 酒馆的 PNG 角色卡字节
 */
function encodePngCard(coverPngBuffer, cardObject) {
  const chunks = _readChunks(coverPngBuffer);
  const jsonText = JSON.stringify(cardObject);
  const base64Payload = Buffer.from(jsonText, 'utf8').toString('base64');
  const charaData = Buffer.concat([
    Buffer.from('chara\0', 'latin1'),
    Buffer.from(base64Payload, 'latin1')
  ]);
  const charaChunk = _buildChunk('tEXt', charaData);

  const outParts = [PNG_SIGNATURE];
  for (const chunk of chunks) {
    if (_isCharaTextChunk(chunk)) continue;
    if (chunk.type === 'IEND') {
      outParts.push(charaChunk);
    }
    outParts.push(_buildChunk(chunk.type, chunk.data));
  }
  return Buffer.concat(outParts);
}

/**
 * 从 Spec V2 PNG 角色卡中无损提取并解析内嵌 JSON 对象（同时校验全部 PNG Chunk 的 CRC32）
 * @param {Buffer} cardPngBuffer PNG 角色卡字节
 * @returns {Object}             解析后的角色卡 JSON 对象
 */
function decodePngCard(cardPngBuffer) {
  const chunks = _readChunks(cardPngBuffer);
  for (const chunk of chunks) {
    if (chunk.type !== 'tEXt') continue;
    const nul = chunk.data.indexOf(0x00);
    if (nul <= 0) continue;
    const keyword = chunk.data.subarray(0, nul).toString('latin1');
    if (keyword === 'chara') {
      const b64 = chunk.data.subarray(nul + 1).toString('latin1');
      const utf8 = Buffer.from(b64, 'base64').toString('utf8');
      return JSON.parse(utf8);
    }
  }
  throw new Error('PNG 文件中未找到 tEXt(chara) 角色卡数据块');
}

module.exports = {
  PNG_SIGNATURE,
  encodePngCard,
  decodePngCard
};
