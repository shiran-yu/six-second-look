import assert from "node:assert/strict";
import { test } from "node:test";
import { imageSize } from "../../convex/imageSize.ts";

// The first bytes of real files, all 37 by 53 pixels.
const HEADERS = {
  PNG: "iVBORw0KGgoAAAANSUhEUgAAACUAAAA1CAIAAABJKrXP",
  JPEG: "/9j/4AAQSkZJRgABAgAAAQABAAD//gAQTGF2YzYyLjExLjEwMAD/2wBDAAgEBAQEBAUFBQUFBQYGBgYGBgYGBgYGBgYHBwcICAgHBwcGBgcHCAgICAkJCQgICAgJCQoKCgwMCwsODg4RERT/xABNAAEBAAAAAAAAAAAAAAAAAAAABgEBAQEAAAAAAAAAAAAAAAAAAAYHEAEAAAAAAAAAAAAAAAAAAAAAEQEAAAAAAAAAAAAAAAAAAAAA/8AAEQgANQAlAwEiAAIRAAMRAA==",
  "WebP with loss": "UklGRlYAAABXRUJQVlA4IEoAAACwAwCdASolADUAPpFIoEwlpCMiIg==",
  "WebP without loss": "UklGRiIAAABXRUJQVlA4TBUAAAAvJAANAAcQ9Y/+",
  "WebP with more parts": "UklGRoAAAABXRUJQVlA4WAoAAAAQAAAAJAAANAAAQUxQSBAAAAABBw==",
};

for (const [format, header] of Object.entries(HEADERS)) {
  test(`the size of a ${format} file is read from its header`, () => {
    const bytes = new Uint8Array(Buffer.from(header, "base64"));
    assert.deepEqual(imageSize(bytes), { width: 37, height: 53 });
    assert.equal(imageSize(bytes.slice(0, 12)), null, "cut short");
  });
}

test("the first bytes of a format are not enough", () => {
  for (const start of [[0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], [0xff, 0xd8, 0xff, 0xe0], []]) {
    const junk = new Uint8Array([...start, ...Array<number>(40).fill(1)]);
    assert.equal(imageSize(junk), null);
  }
});

test("a JPEG with padding before a marker is read", () => {
  const bytes = Buffer.from(HEADERS.JPEG, "base64");
  const padded = new Uint8Array([...bytes.subarray(0, 2), 0xff, 0xff, ...bytes.subarray(2)]);
  assert.deepEqual(imageSize(padded), { width: 37, height: 53 });
});
