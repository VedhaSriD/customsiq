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

function buildDraftPayload(
  doc: IDocument,
  user: AuthenticatedUser
): PreDeclarationDraftPayload {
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
        }`
      )
      .text(`Exporter: ${h.exporterName ?? '-'}`)
      .text(`Importer: ${h.importerName ?? '-'}`);

    pdf.moveDown(0.8);
    pdf.font('Helvetica-Bold').fontSize(11).text('Approved Line Items');
    pdf.moveDown(0.3);

    const startX = 40;
    const colWidths = [155, 42, 35, 55, 55, 48, 65, 60];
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

    const drawRow = (
      cells: string[],
      yPos: number,
      isHeader: boolean
    ): number => {
      pdf.font(isHeader ? 'Helvetica-Bold' : 'Helvetica').fontSize(8);
      let maxHeight = 14;
      cells.forEach((cell, idx) => {
        const hCell = pdf.heightOfString(cell, {
          width: colWidths[idx] - 4,
        });
        if (hCell + 6 > maxHeight) {
          maxHeight = hCell + 6;
        }
      });

      let xPos = startX;
      cells.forEach((cell, idx) => {
        pdf.text(cell, xPos + 2, yPos + 3, {
          width: colWidths[idx] - 4,
        });
        xPos += colWidths[idx];
      });

      pdf
        .moveTo(startX, yPos + maxHeight)
        .lineTo(startX + colWidths.reduce((a, b) => a + b, 0), yPos + maxHeight)
        .strokeColor('#CCCCCC')
        .lineWidth(0.5)
        .stroke();

      return yPos + maxHeight;
    };

    let y = pdf.y;
    y = drawRow(headers, y, true);

    for (const item of payload.lineItems) {
      if (y > 740) {
        pdf.addPage();
        y = 40;
        y = drawRow(headers, y, true);
      }

      y = drawRow(
        [
          item.description,
          item.quantity !== null ? String(item.quantity) : '-',
          item.unit ?? '-',
          item.unitPrice !== null ? String(item.unitPrice) : '-',
          item.totalValue !== null ? String(item.totalValue) : '-',
          item.countryOfOrigin ?? '-',
          item.approvedCode ?? '-',
          item.approvedSource ?? '-',
        ],
        y,
        false
      );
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
