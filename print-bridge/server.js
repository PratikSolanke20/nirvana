/**
 * Cafe Nirvana — Local Thermal Print Bridge (Zero npm dependencies, Node.js built-ins only)
 * Routes:
 *   1. Kitchen KOT & Water/Waiter slips -> TCP 192.168.1.251:9100 (RP3200 plus)
 *   2. Final Customer Bill -> Direct Windows Raw Spooler (THERMAL Receipt Printer) + \\localhost\THERMAL fallback
 */
import http from 'node:http';
import net from 'node:net';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFile } from 'node:child_process';

const PORT = process.env.PORT || 9100;
const KITCHEN_PRINTER_IP = process.env.KITCHEN_PRINTER_IP || '192.168.1.251';
const KITCHEN_PRINTER_PORT = 9100;
const USB_PRINTER_SHARE = process.env.USB_PRINTER_SHARE || 'THERMAL';
const USB_PRINTER_NAME = process.env.USB_PRINTER_NAME || 'THERMAL Receipt Printer';

// ESC/POS Control Bytes
const ESC = 0x1b;
const GS = 0x1d;
const INIT = Buffer.from([ESC, 0x40]);
const ALIGN_LEFT = Buffer.from([ESC, 0x61, 0x00]);
const ALIGN_CENTER = Buffer.from([ESC, 0x61, 0x01]);
const BOLD_ON = Buffer.from([ESC, 0x45, 0x01]);
const BOLD_OFF = Buffer.from([ESC, 0x45, 0x00]);
const FONT_A = Buffer.from([ESC, 0x4d, 0x00]);
const FONT_B = Buffer.from([ESC, 0x4d, 0x01]); // Smaller compact receipt font (9 dots/char)
const LEFT_MARGIN_CENTERED = Buffer.from([GS, 0x4c, 36, 0]); // ~4.5mm left margin to center 50-char Font B across 7.4cm paper
const LEFT_MARGIN_ZERO = Buffer.from([GS, 0x4c, 0, 0]);
const DOUBLE_SIZE = Buffer.from([GS, 0x21, 0x11]); // 2x Width & 2x Height
const DOUBLE_HEIGHT = Buffer.from([GS, 0x21, 0x01]); // 1x Width & 2x Height (bold tall kitchen readable text)
const NORMAL_SIZE = Buffer.from([GS, 0x21, 0x00]);
const CUT_PAPER = Buffer.from([GS, 0x56, 0x41, 0x10]);

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LOGO_ESCPOS_PATH = path.join(__dirname, 'logo-escpos.bin');
let CACHED_LOGO_BUFFER = null;
try {
  if (fs.existsSync(LOGO_ESCPOS_PATH)) {
    CACHED_LOGO_BUFFER = fs.readFileSync(LOGO_ESCPOS_PATH);
  }
} catch {
  CACHED_LOGO_BUFFER = null;
}

/**
 * Generates crisp, high-contrast ESC/POS native QR code.
 * Uses module size 8 & Error Correction M so QR is large, centered, and scans fast on mobile.
 */
function buildEscPosQr(urlText) {
  const data = Buffer.from(urlText, 'utf8');
  const len = data.length + 3;
  const pL = len % 256;
  const pH = Math.floor(len / 256);

  return Buffer.concat([
    // Select QR model 2
    Buffer.from([GS, 0x28, 0x6b, 0x04, 0x00, 0x31, 0x41, 0x32, 0x00]),
    // Module size 8 (large & sharp inside 7.4cm receipt)
    Buffer.from([GS, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x43, 0x08]),
    // Error correction level M (0x31 = 49)
    Buffer.from([GS, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x45, 0x31]),
    // Store QR payload
    Buffer.from([GS, 0x28, 0x6b, pL, pH, 0x31, 0x50, 0x30]),
    data,
    // Print QR symbol
    Buffer.from([GS, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x51, 0x30]),
  ]);
}

function sendToTcpPrinter(ip, port, buffer) {
  return new Promise((resolve, reject) => {
    const client = new net.Socket();
    client.setTimeout(4000);
    client.connect(port, ip, () => {
      client.write(buffer, () => {
        client.end();
        resolve();
      });
    });
    client.on('error', (err) => reject(err));
    client.on('timeout', () => {
      client.destroy();
      reject(new Error(`Timeout connecting to ${ip}:${port}`));
    });
  });
}

/**
 * Sends raw ESC/POS bytes directly through Windows Win32 winspool.drv Raw Printer API.
 * Works reliably on Windows 10/11 without SMB loopback issues or browser print dialogs.
 */
function sendRawWin32Spooler(printerName, binFilePath) {
  return new Promise((resolve, reject) => {
    const psScript = `
$ErrorActionPreference = 'Stop'
Add-Type -TypeDefinition @"
using System;
using System.IO;
using System.Runtime.InteropServices;

public class RawPrinterHelper {
  [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Ansi)]
  public class DOCINFOA {
    [MarshalAs(UnmanagedType.LPStr)] public string pDocName;
    [MarshalAs(UnmanagedType.LPStr)] public string pOutputFile;
    [MarshalAs(UnmanagedType.LPStr)] public string pDataType;
  }
  [DllImport("winspool.Drv", EntryPoint = "OpenPrinterA", SetLastError = true, CharSet = CharSet.Ansi)]
  public static extern bool OpenPrinter(string szPrinter, out IntPtr hPrinter, IntPtr pd);
  [DllImport("winspool.Drv", EntryPoint = "ClosePrinter", SetLastError = true)]
  public static extern bool ClosePrinter(IntPtr hPrinter);
  [DllImport("winspool.Drv", EntryPoint = "StartDocPrinterA", SetLastError = true, CharSet = CharSet.Ansi)]
  public static extern bool StartDocPrinter(IntPtr hPrinter, int level, [In, MarshalAs(UnmanagedType.LPStruct)] DOCINFOA di);
  [DllImport("winspool.Drv", EntryPoint = "EndDocPrinter", SetLastError = true)]
  public static extern bool EndDocPrinter(IntPtr hPrinter);
  [DllImport("winspool.Drv", EntryPoint = "StartPagePrinter", SetLastError = true)]
  public static extern bool StartPagePrinter(IntPtr hPrinter);
  [DllImport("winspool.Drv", EntryPoint = "EndPagePrinter", SetLastError = true)]
  public static extern bool EndPagePrinter(IntPtr hPrinter);
  [DllImport("winspool.Drv", EntryPoint = "WritePrinter", SetLastError = true)]
  public static extern bool WritePrinter(IntPtr hPrinter, IntPtr pBytes, int dwCount, out int dwWritten);

  public static void SendFile(string printerName, string filePath) {
    byte[] bytes = File.ReadAllBytes(filePath);
    IntPtr hPrinter;
    if (!OpenPrinter(printerName, out hPrinter, IntPtr.Zero)) {
      throw new Exception("OpenPrinter failed for: " + printerName + " (Win32 error " + Marshal.GetLastWin32Error() + ")");
    }
    try {
      DOCINFOA di = new DOCINFOA();
      di.pDocName = "Cafe Nirvana Receipt";
      di.pDataType = "RAW";
      if (!StartDocPrinter(hPrinter, 1, di)) throw new Exception("StartDocPrinter failed");
      if (!StartPagePrinter(hPrinter)) throw new Exception("StartPagePrinter failed");
      IntPtr unmanaged = Marshal.AllocCoTaskMem(bytes.Length);
      Marshal.Copy(bytes, 0, unmanaged, bytes.Length);
      int written;
      bool ok = WritePrinter(hPrinter, unmanaged, bytes.Length, out written);
      Marshal.FreeCoTaskMem(unmanaged);
      EndPagePrinter(hPrinter);
      EndDocPrinter(hPrinter);
      if (!ok) throw new Exception("WritePrinter failed");
    } finally {
      ClosePrinter(hPrinter);
    }
  }
}
"@
$target = (Get-Printer | Where-Object { $_.ShareName -eq '${USB_PRINTER_SHARE}' -or $_.Name -eq '${printerName}' -or $_.Name -like '*THERMAL*' } | Select-Object -First 1).Name
if (-not $target) { $target = '${printerName}' }
[RawPrinterHelper]::SendFile($target, '${binFilePath.replace(/'/g, "''")}')
`;

    execFile(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', psScript],
      (err, stdout, stderr) => {
        if (err) return reject(new Error(stderr || err.message));
        resolve(stdout);
      }
    );
  });
}

async function sendToUsbThermalPrinter(shareName, printerName, buffer) {
  const tmpFile = path.join(os.tmpdir(), `nirvana-bill-${Date.now()}.bin`);
  await fs.promises.writeFile(tmpFile, buffer);

  try {
    // Primary: Direct Win32 Raw Spooler (no SMB loopback issue, zero print dialog)
    await sendRawWin32Spooler(printerName, tmpFile);
  } catch (spoolErr) {
    // Secondary fallback: Windows UNC share copy
    await new Promise((resolve, reject) => {
      const target = `\\\\localhost\\${shareName}`;
      execFile('cmd.exe', ['/c', 'copy', '/b', tmpFile, target], (copyErr) => {
        if (copyErr) {
          return reject(
            new Error(
              `USB THERMAL print failed (${spoolErr.message}; share copy also failed: ${copyErr.message})`
            )
          );
        }
        resolve();
      });
    });
  } finally {
    fs.promises.unlink(tmpFile).catch(() => {});
  }
}

function padRight(str, width) {
  const s = String(str);
  return s.length >= width ? s.slice(0, width) : s + ' '.repeat(width - s.length);
}

function padLeft(str, width) {
  const s = String(str);
  return s.length >= width ? s.slice(0, width) : ' '.repeat(width - s.length) + s;
}

function wrapLine(text, width) {
  const words = String(text || '').split(/\s+/);
  const lines = [];
  let current = '';
  for (const word of words) {
    if (!current) {
      current = word.slice(0, width);
    } else if (current.length + 1 + word.length <= width) {
      current += ' ' + word;
    } else {
      lines.push(current);
      current = word.slice(0, width);
    }
  }
  if (current) lines.push(current);
  return lines;
}

function formatKitchenKot(payload) {
  // High-visibility Kitchen KOT: 2x header + Bold Double-Height (6mm tall) Dish & Qty for effortless reading
  const head = `TABLE ${String(payload.tableNumber).padStart(2, '0')} (${payload.diningType})`;
  const title = payload.isAddOn ? 'ADD-ON KITCHEN ORDER' : 'KITCHEN ORDER';
  const lineWidth = 40; // Font A width on 7.4cm paper

  const itemBlocks = [];
  for (const it of payload.items || []) {
    const qtyTag = ` x ${it.quantity}`;
    const nameLines = wrapLine(it.name, lineWidth - qtyTag.length - 1);
    const firstLine = `${padRight(nameLines[0] || '', lineWidth - qtyTag.length)}${qtyTag}`;
    itemBlocks.push(Buffer.from(firstLine + '\n', 'utf8'));
    for (let i = 1; i < nameLines.length; i++) {
      itemBlocks.push(Buffer.from(`  ${nameLines[i]}\n`, 'utf8'));
    }
  }

  return Buffer.concat([
    INIT,
    LEFT_MARGIN_ZERO,
    ALIGN_CENTER,
    FONT_A,
    BOLD_ON,
    DOUBLE_SIZE,
    Buffer.from(`${title}\n`, 'utf8'),
    Buffer.from(`${head}\n`, 'utf8'),
    NORMAL_SIZE,
    BOLD_OFF,
    Buffer.from(`Time: ${payload.time}\n`, 'utf8'),
    ALIGN_LEFT,
    Buffer.from('========================================\n', 'utf8'),
    BOLD_ON,
    DOUBLE_HEIGHT,
    Buffer.from(`${padRight('DISH', 34)}${padLeft('QTY', 6)}\n`, 'utf8'),
    NORMAL_SIZE,
    BOLD_OFF,
    Buffer.from('----------------------------------------\n', 'utf8'),
    BOLD_ON,
    DOUBLE_HEIGHT,
    ...itemBlocks,
    NORMAL_SIZE,
    BOLD_OFF,
    Buffer.from('========================================\n\n\n\n', 'utf8'),
    CUT_PAPER,
  ]);
}

function formatServiceSlip(payload) {
  return Buffer.concat([
    INIT,
    LEFT_MARGIN_ZERO,
    ALIGN_CENTER,
    BOLD_ON,
    DOUBLE_SIZE,
    Buffer.from(`${payload.requestType}\n`, 'utf8'),
    Buffer.from(`TABLE ${String(payload.tableNumber).padStart(2, '0')}\n`, 'utf8'),
    NORMAL_SIZE,
    BOLD_OFF,
    Buffer.from(`Requested at: ${payload.time}\n\n\n`, 'utf8'),
    CUT_PAPER,
  ]);
}

function formatCustomerBill(receipt) {
  // 7.4cm Centered Receipt: official raster logo + 50-char Font B centered + large module-8 QR
  const addressLines = wrapLine(receipt.address, 46).join('\n');
  const parts = [
    INIT,
    LEFT_MARGIN_ZERO,
    ALIGN_CENTER,
  ];

  if (CACHED_LOGO_BUFFER) {
    parts.push(CACHED_LOGO_BUFFER, Buffer.from('\n', 'utf8'));
  }

  parts.push(
    FONT_A,
    BOLD_ON,
    Buffer.from(`${receipt.cafeName}\n`, 'utf8'),
    BOLD_OFF,
    FONT_B,
    Buffer.from(`${receipt.tagline}\n`, 'utf8'),
    Buffer.from(`${addressLines}\n`, 'utf8'),
    Buffer.from(`Phone: ${receipt.phone}  |  ${receipt.instagram}\n`, 'utf8'),
    LEFT_MARGIN_CENTERED,
    ALIGN_LEFT,
    Buffer.from('--------------------------------------------------\n', 'utf8'),
    Buffer.from(`${padRight(`Bill: ${receipt.billNo}`, 25)}${padLeft(`Date: ${receipt.date}`, 25)}\n`, 'utf8'),
    Buffer.from(`${padRight(`Table: ${receipt.tableDisplay}`, 26)}${padLeft(`Time: ${receipt.time}`, 24)}\n`, 'utf8'),
    Buffer.from('--------------------------------------------------\n', 'utf8'),
    BOLD_ON,
    Buffer.from('ITEM                    QTY     RATE        AMOUNT\n', 'utf8'),
    BOLD_OFF,
    Buffer.from('--------------------------------------------------\n', 'utf8'),
  );

  for (const grp of receipt.groups) {
    parts.push(BOLD_ON, Buffer.from(`${String(grp.orderLabel).slice(0, 50)}\n`, 'utf8'), BOLD_OFF);
    for (const it of grp.items) {
      const nameLines = wrapLine(it.name, 22);
      const firstLine = `${padRight(nameLines[0] || '', 22)} ${padLeft(it.qty, 4)} ${padLeft(it.rate, 8)} ${padLeft(it.amount.toFixed(2), 13)}\n`;
      parts.push(Buffer.from(firstLine, 'utf8'));
      for (let i = 1; i < nameLines.length; i++) {
        parts.push(Buffer.from(`  ${nameLines[i]}\n`, 'utf8'));
      }
    }
  }

  parts.push(
    Buffer.from('--------------------------------------------------\n', 'utf8'),
    Buffer.from(`Total Items: ${receipt.totalItems}\n`, 'utf8'),
    Buffer.from(`${padRight('Sub Total', 36)}${padLeft(receipt.subTotal.toFixed(2), 14)}\n`, 'utf8'),
    Buffer.from(`${padRight('Takeaway Charge', 36)}${padLeft(receipt.takeawayCharge.toFixed(2), 14)}\n`, 'utf8')
  );

  if (receipt.loyaltyDiscount > 0) {
    parts.push(
      Buffer.from(`${padRight('Loyalty Free Order', 36)}${padLeft(`-${receipt.loyaltyDiscount.toFixed(2)}`, 14)}\n`, 'utf8')
    );
  }

  parts.push(
    Buffer.from('==================================================\n', 'utf8'),
    BOLD_ON,
    Buffer.from(`${padRight('GRAND TOTAL', 32)}${padLeft(`Rs. ${receipt.grandTotal.toFixed(2)}`, 18)}\n`, 'utf8'),
    BOLD_OFF,
    Buffer.from('==================================================\n', 'utf8'),
    Buffer.from(`Paid by : ${receipt.paymentMethod}\n`, 'utf8'),
    Buffer.from('--------------------------------------------------\n', 'utf8'),
    LEFT_MARGIN_ZERO,
    ALIGN_CENTER,
    Buffer.from('Loved it? Scan to review us on Google\n\n', 'utf8'),
    buildEscPosQr(receipt.reviewQrUrl),
    Buffer.from('\n\n', 'utf8'),
    LEFT_MARGIN_CENTERED,
    Buffer.from('--------------------------------------------------\n', 'utf8'),
    LEFT_MARGIN_ZERO,
    ALIGN_CENTER,
    BOLD_ON,
    Buffer.from('Thank You for Your Order!\n', 'utf8'),
    BOLD_OFF,
    Buffer.from('VISIT AGAIN\n', 'utf8'),
    Buffer.from('Tip: Rs 10 extra for Takeaway\n\n\n\n', 'utf8'),
    CUT_PAPER
  );

  return Buffer.concat(parts);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => (raw += chunk));
    req.on('end', () => {
      try {
        resolve(JSON.parse(raw || '{}'));
      } catch (e) {
        reject(e);
      }
    });
  });
}

const server = http.createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Private-Network', 'true');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  if (req.method === 'GET' && req.url === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(
      JSON.stringify({
        status: 'Cafe Nirvana Print Bridge Active',
        kitchenPrinterIp: KITCHEN_PRINTER_IP,
        usbPrinterShare: USB_PRINTER_SHARE,
        usbPrinterName: USB_PRINTER_NAME,
      })
    );
    return;
  }

  try {
    if (req.method === 'POST' && req.url === '/print/kitchen') {
      const payload = await readJsonBody(req);
      const buf = formatKitchenKot(payload);
      await sendToTcpPrinter(payload.printerIp || KITCHEN_PRINTER_IP, KITCHEN_PRINTER_PORT, buf);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true }));
      return;
    }

    if (req.method === 'POST' && req.url === '/print/service') {
      const payload = await readJsonBody(req);
      const buf = formatServiceSlip(payload);
      await sendToTcpPrinter(payload.printerIp || KITCHEN_PRINTER_IP, KITCHEN_PRINTER_PORT, buf);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true }));
      return;
    }

    if (req.method === 'POST' && req.url === '/print/bill') {
      const payload = await readJsonBody(req);
      const buf = formatCustomerBill(payload);
      await sendToUsbThermalPrinter(
        payload.printerShareName || USB_PRINTER_SHARE,
        USB_PRINTER_NAME,
        buf
      );
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true }));
      return;
    }

    if (req.method === 'POST' && req.url === '/print/test-usb') {
      const testParts = [INIT, LEFT_MARGIN_ZERO, ALIGN_CENTER];
      if (CACHED_LOGO_BUFFER) {
        testParts.push(CACHED_LOGO_BUFFER, Buffer.from('\n', 'utf8'));
      }
      testParts.push(
        BOLD_ON,
        Buffer.from('CAFE NIRVANA - USB PRINTER TEST\n', 'utf8'),
        BOLD_OFF,
        Buffer.from(`Printer: ${USB_PRINTER_NAME} (${USB_PRINTER_SHARE})\n`, 'utf8'),
        Buffer.from('Google Review QR Test:\n\n', 'utf8'),
        buildEscPosQr('https://maps.google.com/?cid=12388768476277820277'),
        Buffer.from('\n\nTest Complete!\n\n\n', 'utf8'),
        CUT_PAPER
      );
      const testBuf = Buffer.concat(testParts);
      await sendToUsbThermalPrinter(USB_PRINTER_SHARE, USB_PRINTER_NAME, testBuf);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true }));
      return;
    }

    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: false, error: 'Route not found' }));
  } catch (err) {
    console.error('Print error:', err.message);
    res.writeHead(500, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: false, error: err.message }));
  }
});

server.listen(PORT, () => {
  console.log(`Cafe Nirvana Print Bridge listening on http://localhost:${PORT}`);
  console.log(`Kitchen Printer (RP3200 plus): ${KITCHEN_PRINTER_IP}:${KITCHEN_PRINTER_PORT}`);
  console.log(`USB Billing Printer: ${USB_PRINTER_NAME} (Share: ${USB_PRINTER_SHARE})`);
  console.log(
    CACHED_LOGO_BUFFER
      ? `Receipt Logo Loaded: ${CACHED_LOGO_BUFFER.length} bytes (${LOGO_ESCPOS_PATH})`
      : `WARNING: Receipt Logo NOT found at ${LOGO_ESCPOS_PATH}`
  );
});
