import PDFDocument from 'pdfkit';
import { Types } from 'mongoose';
import { DocumentModel, IDocument } from '../models/Document.model';
import { AuthenticatedUser } from '../types/express';
import { ApiError } from '../utils/ApiError';
import { logAudit } from './audit.service';

export interface PreDeclarationDraftPayload {
  title: string;
  disclaimer: string;
  generatedAt: string;
  documentId: string;
  originalFileName: string;
  approver: {
    name: string;
    email: string;
  };
  header: IDocument['header'];
  lineItemsTotal: number;
  totalsMismatch: boolean;
  lineItems: Array<{
    description: string;
    quantity: number | null;
    unit: string | null;
    unitPrice: number | null;
    totalValue: number | null;
    countryOfOrigin: string | null;
    approvedCode: string | null;
    approvedSource: string | null;
    overridden: boolean;
    approvedAt: string | null;
  }>;
}

const DRAFT_TITLE = 'PRE-DECLARATION DRAFT - NOT A CUSTOMS FILING';
const DRAFT_DISCLAIMER =
  'Decision support only. This pre-declaration draft is NOT a customs filing. ' +
  'The importer/exporter remains legally responsible for verifying and declaring accurate HS/ITC-HS codes.';

export function computeTotalsSummary(
  lineItems: Array<{
    totalValue: number | null;
    quantity: number | null;
    unitPrice: number | null;
  }>,
  declaredTotalValue: number | null
): { lineItemsTotal: number; totalsMismatch: boolean } {
  let sum = 0;
  for (const item of lineItems) {
    if (typeof item.totalValue === 'number' && Number.isFinite(item.totalValue)) {
      sum += item.totalValue;
    } else if (
      typeof item.quantity === 'number' &&
      Number.isFinite(item.quantity) &&
      typeof item.unitPrice === 'number' &&
      Number.isFinite(item.unitPrice)
    ) {
      sum += item.quantity * item.unitPrice;
    }
  }
  const lineItemsTotal = Math.round(sum * 100) / 100;
  const totalsMismatch =
    typeof declaredTotalValue === 'number' &&
    Number.isFinite(declaredTotalValue) &&
    Math.round(Math.abs(declaredTotalValue - lineItemsTotal) * 100) / 100 > 0.01;
  return { lineItemsTotal, totalsMismatch };
}

function buildDraftPayload(
  doc: IDocument,
  user: AuthenticatedUser
): PreDeclarationDraftPayload {
  const { lineItemsTotal, totalsMismatch } = computeTotalsSummary(
    doc.lineItems,
    doc.header.declaredTotalValue
  );
  return {
    title: DRAFT_TITLE,
    disclaimer: DRAFT_DISCLAIMER,
    generatedAt: new Date().toISOString(),
    documentId: doc._id.toString(),
    originalFileName: doc.originalFileName,
    approver: {
      name: user.name,
      email: user.email,
    },
    header: doc.header,
    lineItemsTotal,
    totalsMismatch,
    lineItems: doc.lineItems.map((item) => ({
      description: item.description,
      quantity: item.quantity,
      unit: item.unit,
      unitPrice: item.unitPrice,
      totalValue: item.totalValue,
      countryOfOrigin: item.countryOfOrigin,
      approvedCode: item.classification.approvedCode,
      approvedSource: item.classification.approvedSource,
      overridden: item.classification.overridden,
      approvedAt: item.classification.approvedAt
        ? item.classification.approvedAt.toISOString()
        : null,
    })),
  };
}

function renderPdfBuffer(payload: PreDeclarationDraftPayload): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const pdf = new PDFDocument({
      margin: 40,
      size: 'A4',
      bufferPages: true,
    });

    const chunks: Buffer[] = [];
    pdf.on('data', (chunk: Buffer) => chunks.push(chunk));
    pdf.on('end', () => resolve(Buffer.concat(chunks)));
    pdf.on('error', reject);

    // Title
    pdf.font('Helvetica-Bold').fontSize(14).text(payload.title, {
      align: 'center',
    });
    pdf.moveDown(0.5);
    pdf
      .font('Helvetica')
      .fontSize(9)
      .text(`Generated At (UTC): ${payload.generatedAt}`)
      .text(`Approved By: ${payload.approver.name} (${payload.approver.email})`)
      .text(`Source File: ${payload.originalFileName}`)
      .text(`Document ID: ${payload.documentId}`);

    pdf.moveDown(0.8);
    pdf.font('Helvetica-Bold').fontSize(11).text('Invoice Header');
    pdf.moveDown(0.25);

    const h = payload.header;
    pdf
      .font('Helvetica')
      .fontSize(9)
      .text(`Invoice Number: ${h.invoiceNumber ?? '-'}`)
      .text(`Invoice Date: ${h.invoiceDate ?? '-'}`)
      .text(`Currency: ${h.currency ?? '-'}   Incoterm: ${h.incoterm ?? '-'}`)
      .text(
        `Declared Total Value: ${
          h.declaredTotalValue !== null && h.declaredTotalValue !== undefined
            ? String(h.declaredTotalValue)
            : '-'
        }   Line Items Total: ${payload.lineItemsTotal.toFixed(2)}`
      );

    if (payload.totalsMismatch) {
      pdf
        .font('Helvetica-Bold')
        .fontSize(8.5)
        .fillColor('#B92E1B')
        .text(
          `Notice: Line items total (${payload.lineItemsTotal.toFixed(
            2
          )}) does not match declared total (${h.declaredTotalValue}).`
        )
        .fillColor('#000000');
    }

    pdf
      .font('Helvetica')
      .fontSize(9)
      .text(`Exporter: ${h.exporterName ?? '-'}`)
      .text(`Importer: ${h.importerName ?? '-'}`);

    pdf.moveDown(0.8);
    pdf.font('Helvetica-Bold').fontSize(11).text('Approved Line Items');
    pdf.moveDown(0.3);

    const startX = 40;
    const cellPad = 6;
    const colWidths = [155, 42, 35, 55, 55, 48, 65, 60];
    const colAligns: Array<'left' | 'right'> = [
      'left',
      'right',
      'left',
      'right',
      'right',
      'left',
      'left',
      'left',
    ];
    const colXs: number[] = [];
    let runningX = startX;
    for (const w of colWidths) {
      colXs.push(runningX);
      runningX += w;
    }

    const headers = [
      'Description',
      'Qty',
      'Unit',
      'Unit Price',
      'Value',
      'Origin',
      'HS Code',
      'Source',
    ];

    const measureRowHeight = (cells: string[], isHeader: boolean): number => {
      pdf.font(isHeader ? 'Helvetica-Bold' : 'Helvetica').fontSize(8);
      let maxHeight = 12 + cellPad * 2;
      cells.forEach((cell, idx) => {
        const innerWidth = Math.max(10, colWidths[idx] - cellPad * 2);
        const hCell = pdf.heightOfString(cell, { width: innerWidth });
        if (hCell + cellPad * 2 > maxHeight) {
          maxHeight = hCell + cellPad * 2;
        }
      });
      return maxHeight;
    };

    const drawRow = (
      cells: string[],
      yPos: number,
      isHeader: boolean,
      rowHeight: number
    ): number => {
      pdf.font(isHeader ? 'Helvetica-Bold' : 'Helvetica').fontSize(8);
      cells.forEach((cell, idx) => {
        const innerWidth = Math.max(10, colWidths[idx] - cellPad * 2);
        pdf.text(cell, colXs[idx] + cellPad, yPos + cellPad, {
          width: innerWidth,
          align: colAligns[idx],
        });
      });

      pdf
        .moveTo(startX, yPos + rowHeight)
        .lineTo(startX + colWidths.reduce((a, b) => a + b, 0), yPos + rowHeight)
        .strokeColor('#CCCCCC')
        .lineWidth(0.5)
        .stroke();

      return yPos + rowHeight;
    };

    let y = pdf.y;
    const headerHeight = measureRowHeight(headers, true);
    y = drawRow(headers, y, true, headerHeight);

    for (const item of payload.lineItems) {
      const rowCells = [
        item.description,
        item.quantity !== null ? String(item.quantity) : '-',
        item.unit ?? '-',
        item.unitPrice !== null ? String(item.unitPrice) : '-',
        item.totalValue !== null ? String(item.totalValue) : '-',
        item.countryOfOrigin ?? '-',
        item.approvedCode ?? '-',
        item.approvedSource ?? '-',
      ];
      const rowHeight = measureRowHeight(rowCells, false);

      if (y + rowHeight > 760) {
        pdf.addPage();
        y = 40;
        y = drawRow(headers, y, true, headerHeight);
      }

      y = drawRow(rowCells, y, false, rowHeight);
    }

    pdf.moveDown(1.2);
    if (pdf.y > 760) {
      pdf.addPage();
    }
    pdf
      .font('Helvetica-Oblique')
      .fontSize(8.5)
      .text(payload.disclaimer, 40, Math.max(pdf.y, y + 16), {
        width: 515,
      });

    pdf.end();
  });
}

export async function exportPreDeclarationDraft(
  user: AuthenticatedUser,
  documentId: string,
  format: 'pdf' | 'json'
): Promise<{
  contentType: string;
  fileName: string;
  body: Buffer;
}> {
  const doc = await DocumentModel.findOne({
    _id: new Types.ObjectId(documentId),
    owner: user._id,
  });

  if (!doc) {
    throw new ApiError(404, 'DOCUMENT_NOT_FOUND', 'Document not found');
  }

  const allApproved =
    doc.lineItems.length > 0 &&
    doc.lineItems.every((item) => item.classification.status === 'approved');

  if (!allApproved) {
    throw new ApiError(
      409,
      'APPROVAL_REQUIRED',
      'All line items must be approved before exporting a pre-declaration draft'
    );
  }

  const payload = buildDraftPayload(doc, user);

  await logAudit({
    document: doc._id,
    user: user._id,
    action: 'EXPORTED',
    itemId: null,
    meta: { format },
  });

  const safeBase = doc.originalFileName
    .replace(/\.[^.]+$/, '')
    .replace(/[^a-zA-Z0-9_-]/g, '_');

  if (format === 'json') {
    return {
      contentType: 'application/json; charset=utf-8',
      fileName: `${safeBase}_pre_declaration_draft.json`,
      body: Buffer.from(JSON.stringify(payload, null, 2), 'utf8'),
    };
  }

  const pdfBuffer = await renderPdfBuffer(payload);
  return {
    contentType: 'application/pdf',
    fileName: `${safeBase}_pre_declaration_draft.pdf`,
    body: pdfBuffer,
  };
}
