/*
 * @Project       : Steam Buff
 * @Description   : Steam 二进制接口的 protobuf 字段读写
 */
((root) => {
  "use strict";
  const maxUint64 = 0xffffffffffffffffn;

  function integer(value) {
    const bytes = [];
    let rest = BigInt(value);
    if (rest < 0n || rest > maxUint64) throw new TypeError("Steam protobuf 整数超出范围");
    do {
      const next = rest >> 7n;
      bytes.push(Number(rest & 127n) | (next ? 128 : 0));
      rest = next;
    } while (rest);
    return bytes;
  }

  const numberField = (tag, value) => [...integer(tag * 8), ...integer(value)];
  const bytesField = (tag, value) => [...integer(tag * 8 + 2), ...integer(value.length), ...value];
  function fixed64Field(tag, value) {
    const data = new DataView(new ArrayBuffer(8));
    const number = BigInt(value);
    if (number < 0n || number > maxUint64) throw new TypeError("Steam protobuf 整数超出范围");
    data.setBigUint64(0, number, true);
    return [...integer(tag * 8 + 1), ...new Uint8Array(data.buffer)];
  }

  function fields(bytes) {
    const result = [];
    let offset = 0;
    function readInteger() {
      let value = 0n;
      for (let shift = 0n; shift <= 63n && offset < bytes.length; shift += 7n) {
        const byte = bytes[offset++];
        value |= BigInt(byte & 127) << shift;
        if (!(byte & 128) && value <= maxUint64) return value;
      }
      throw new TypeError("Steam protobuf 整数格式无效");
    }
    while (offset < bytes.length) {
      const key = readInteger();
      const tag = Number(key >> 3n), wire = Number(key & 7n);
      if (!tag || tag > 0x1fffffff) throw new TypeError("Steam protobuf 字段无效");
      if (wire === 0) {
        result.push({ tag, wire, value: readInteger() });
        continue;
      }
      const length = wire === 2 ? Number(readInteger()) : wire === 1 ? 8 : wire === 5 ? 4 : -1;
      if (length < 0 || length > bytes.length - offset) throw new TypeError("Steam protobuf 长度无效");
      result.push({ tag, wire, value: bytes.subarray(offset, offset + length) });
      offset += length;
    }
    return result;
  }

  root.STSteamProtobuf = Object.freeze({ numberField, bytesField, fixed64Field, fields });
})(globalThis);
