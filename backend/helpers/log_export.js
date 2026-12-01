const path = require('path');
const fs = require('fs-extra');
const ExcelJS = require('exceljs');
const PDFDocument = require('pdfkit');
const {
    Document,
    Packer,
    Paragraph,
    TextRun,
    AlignmentType,
    Table,
    TableRow,
    TableCell,
    WidthType,
    BorderStyle,
    VerticalAlign,
} = require('docx');
const moment = require('moment');

const FONT_DIR = path.join(__dirname, '../assets/fonts');
const FONT_REGULAR = path.join(FONT_DIR, 'NotoSansSC-Regular.ttf');
const FONT_BOLD = path.join(FONT_DIR, 'NotoSansSC-Bold.ttf');

// docx sizes are in half-points: 24 = 12pt, 28 = 14pt, 36 = 18pt
const FONT_TITLE = 36;
const FONT_HEADING = 28;
const FONT_BODY = 24;
const FONT_META = 22;

const TABLE_BORDERS = {
    top: { style: BorderStyle.SINGLE, size: 8, color: '999999' },
    bottom: { style: BorderStyle.SINGLE, size: 8, color: '999999' },
    left: { style: BorderStyle.SINGLE, size: 8, color: '999999' },
    right: { style: BorderStyle.SINGLE, size: 8, color: '999999' },
};

const TABLE_WIDTH = 9000;
const LABEL_WIDTH = 2200;
const VALUE_WIDTH = 6800;


function stripHtml(html) {
    if (!html) return '';
    return String(html)
        .replace(/<[^>]*>/g, '')
        .replace(/&nbsp;/gi, ' ')
        .replace(/&amp;/gi, '&')
        .replace(/&lt;/gi, '<')
        .replace(/&gt;/gi, '>')
        .replace(/&quot;/gi, '"')
        .replace(/&#39;/gi, "'")
        .replace(/\s+\n/g, '\n')
        .trim();
}


function formatDateTime(value) {
    if (!value) return '';
    return moment(value).format('YYYY-MM-DD HH:mm:ss');
}


function formatDateForFilename(value) {
    return moment(value || new Date()).format('YYYY-MM-DD');
}


function getExportExtension(format) {
    if (format === 'docx') return 'docx';
    if (format === 'csv') return 'csv';
    if (format === 'pdf') return 'pdf';
    return 'xlsx';
}


function buildExportFilename(format) {
    return `clog_export_${formatDateForFilename()}.${getExportExtension(format)}`;
}


function buildExportAllFilename(format) {
    return `clog_export_all_${formatDateForFilename()}.${getExportExtension(format)}`;
}


function setDownloadHeaders(res, filename, contentType) {
    const encoded = encodeURIComponent(filename);
    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Disposition', `attachment; filename="${filename.replace(/[^\x20-\x7E]/g, '_')}"; filename*=UTF-8''${encoded}`);
}


function getAuthorName(log) {
    if (!log || !log.createdBy) return '';
    if (typeof log.createdBy === 'string') return log.createdBy;
    return log.createdBy.name || '';
}


function getAuthorEmail(log) {
    if (!log || !log.createdBy) return '';
    if (typeof log.createdBy === 'string') return log.createdBy;
    return log.createdBy.email || '';
}


function getTagNames(log) {
    if (!log || !Array.isArray(log.tags) || !log.tags.length) return '';
    return log.tags
        .filter(Boolean)
        .map(tag => (typeof tag === 'string' ? tag : tag.name))
        .filter(Boolean)
        .join(', ');
}


function getAttachmentNames(log) {
    if (!log || !Array.isArray(log.attachments) || !log.attachments.length) return '';
    return log.attachments.map(item => item.name).filter(Boolean).join(', ');
}


async function loadAttachmentNames(attachmentdir, log) {
    try {
        const date = new Date(log.createdAt);
        const year = date.getUTCFullYear();
        const month = date.getUTCMonth() + 1;
        const day = date.getUTCDate();
        const fileDir = path.join(attachmentdir, year.toString(), month.toString(), day.toString(), log._id.toString());

        if (!(await fs.pathExists(fileDir))) {
            return [];
        }

        const files = await fs.readdir(fileDir);
        return (files || []).map(name => ({ name }));
    } catch (error) {
        console.log('Failed to load attachment names for export:', error.message);
        return [];
    }
}


function toExportRow(log) {
    return {
        createdAt: formatDateTime(log.createdAt),
        author: getAuthorName(log),
        email: getAuthorEmail(log),
        category: log.category || '',
        tags: getTagNames(log),
        title: log.title || '',
        description: stripHtml(log.description),
        attachments: getAttachmentNames(log),
    };
}


function escapeCsvField(value) {
    const text = value == null ? '' : String(value);
    // Always quote every field for stable Excel/CSV parsing.
    return `"${text.replace(/"/g, '""')}"`;
}


function toCsvLine(fields) {
    return fields.map(escapeCsvField).join(',') + '\r\n';
}


async function writeCsv(res, logs, filename) {
    setDownloadHeaders(res, filename, 'text/csv; charset=utf-8');
    res.write('\uFEFF');
    res.write(toCsvLine([
        'Created At',
        'Author',
        'Email',
        'Category',
        'Tags',
        'Title',
        'Description',
        'Attachments',
    ]));

    for (const log of logs) {
        const row = toExportRow(log);
        res.write(toCsvLine([
            row.createdAt,
            row.author,
            row.email,
            row.category,
            row.tags,
            row.title,
            row.description,
            row.attachments,
        ]));
    }

    res.end();
}


async function writeCsvAll(res, sections, filename) {
    setDownloadHeaders(res, filename, 'text/csv; charset=utf-8');
    res.write('\uFEFF');
    res.write(toCsvLine([
        'Logbook',
        'Created At',
        'Author',
        'Email',
        'Category',
        'Tags',
        'Title',
        'Description',
        'Attachments',
    ]));

    for (const section of sections) {
        for (const log of section.logs) {
            const row = toExportRow(log);
            res.write(toCsvLine([
                section.name || '',
                row.createdAt,
                row.author,
                row.email,
                row.category,
                row.tags,
                row.title,
                row.description,
                row.attachments,
            ]));
        }
    }

    res.end();
}


function textParagraphs(text, options = {}) {
    const {
        bold = false,
        size = FONT_BODY,
        spacingAfter = 60,
    } = options;

    const content = (text == null || text === '') ? ' ' : String(text);
    const lines = content.split(/\r?\n/);

    return lines.map(line => new Paragraph({
        children: [
            new TextRun({
                text: line || ' ',
                bold,
                size,
            }),
        ],
        spacing: { after: spacingAfter },
    }));
}


function createFieldRow(label, value) {
    return new TableRow({
        children: [
            new TableCell({
                borders: TABLE_BORDERS,
                width: { size: LABEL_WIDTH, type: WidthType.DXA },
                verticalAlign: VerticalAlign.CENTER,
                shading: { fill: 'F5F5F5' },
                children: textParagraphs(label, { bold: true, size: FONT_BODY }),
            }),
            new TableCell({
                borders: TABLE_BORDERS,
                width: { size: VALUE_WIDTH, type: WidthType.DXA },
                children: textParagraphs(value, { size: FONT_BODY }),
            }),
        ],
    });
}


function createLogTable(row) {
    return new Table({
        width: { size: TABLE_WIDTH, type: WidthType.DXA },
        columnWidths: [LABEL_WIDTH, VALUE_WIDTH],
        rows: [
            createFieldRow('Created At', row.createdAt),
            createFieldRow('Author', row.author),
            createFieldRow('Email', row.email),
            createFieldRow('Category', row.category),
            createFieldRow('Tags', row.tags),
            createFieldRow('Title', row.title),
            createFieldRow('Description', row.description),
            createFieldRow('Attachments', row.attachments),
        ],
    });
}


async function writeExcel(res, logs, filename) {
    setDownloadHeaders(res, filename, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');

    const workbook = new ExcelJS.stream.xlsx.WorkbookWriter({ stream: res });
    const sheet = workbook.addWorksheet('Logs');

    sheet.columns = [
        { header: 'Created At', key: 'createdAt', width: 20 },
        { header: 'Author', key: 'author', width: 16 },
        { header: 'Email', key: 'email', width: 28 },
        { header: 'Category', key: 'category', width: 12 },
        { header: 'Tags', key: 'tags', width: 20 },
        { header: 'Title', key: 'title', width: 30 },
        { header: 'Description', key: 'description', width: 60 },
        { header: 'Attachments', key: 'attachments', width: 40 },
    ];

    sheet.getRow(1).font = { bold: true };

    for (const log of logs) {
        sheet.addRow(toExportRow(log)).commit();
    }

    await workbook.commit();
}


async function writeExcelAll(res, sections, filename) {
    setDownloadHeaders(res, filename, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');

    const workbook = new ExcelJS.stream.xlsx.WorkbookWriter({ stream: res });
    const sheet = workbook.addWorksheet('Logs');

    sheet.columns = [
        { header: 'Logbook', key: 'logbook', width: 24 },
        { header: 'Created At', key: 'createdAt', width: 20 },
        { header: 'Author', key: 'author', width: 16 },
        { header: 'Email', key: 'email', width: 28 },
        { header: 'Category', key: 'category', width: 12 },
        { header: 'Tags', key: 'tags', width: 20 },
        { header: 'Title', key: 'title', width: 30 },
        { header: 'Description', key: 'description', width: 60 },
        { header: 'Attachments', key: 'attachments', width: 40 },
    ];

    sheet.getRow(1).font = { bold: true };

    for (const section of sections) {
        for (const log of section.logs) {
            sheet.addRow({
                logbook: section.name || '',
                ...toExportRow(log),
            }).commit();
        }
    }

    await workbook.commit();
}


async function writeWord(res, logs, filename, logbookName) {
    const children = [
        new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 200 },
            children: [
                new TextRun({
                    text: logbookName || 'Log Export',
                    bold: true,
                    size: FONT_TITLE,
                    color: '1D95F3',
                }),
            ],
        }),
        new Paragraph({
            spacing: { after: 400 },
            children: [
                new TextRun({
                    text: `Exported at ${formatDateTime(new Date())}`,
                    italics: true,
                    size: FONT_META,
                }),
            ],
        }),
    ];

    if (!logs.length) {
        children.push(new Paragraph({
            children: [
                new TextRun({
                    text: 'No logs matched the current filters.',
                    size: FONT_BODY,
                }),
            ],
        }));
    } else {
        logs.forEach((log, index) => {
            const row = toExportRow(log);

            children.push(new Paragraph({
                spacing: { before: index === 0 ? 120 : 360, after: 160 },
                children: [
                    new TextRun({
                        text: `${index + 1}. ${row.title || '(Untitled)'}`,
                        bold: true,
                        size: FONT_HEADING,
                        color: '1D95F3',
                    }),
                ],
            }));

            children.push(createLogTable(row));
        });
    }

    const doc = new Document({
        styles: {
            default: {
                document: {
                    styles: [{
                        id: 'Normal',
                        run: {
                            size: FONT_BODY,
                        },
                    }],
                },
            },
        },
        sections: [{
            properties: {},
            children,
        }],
    });

    const buffer = await Packer.toBuffer(doc);
    setDownloadHeaders(res, filename, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
    res.send(buffer);
}


function appendLogbookSection(children, section, isFirst) {
    children.push(new Paragraph({
        spacing: { before: isFirst ? 200 : 480, after: 200 },
        border: {
            bottom: { style: BorderStyle.SINGLE, size: 12, color: '1D95F3', space: 4 },
        },
        children: [
            new TextRun({
                text: section.name || '(Untitled logbook)',
                bold: true,
                size: FONT_TITLE,
                color: '1D95F3',
            }),
        ],
    }));

    if (!section.logs || !section.logs.length) {
        children.push(new Paragraph({
            spacing: { after: 200 },
            children: [
                new TextRun({
                    text: 'No logs.',
                    italics: true,
                    size: FONT_BODY,
                }),
            ],
        }));
        return;
    }

    section.logs.forEach((log, index) => {
        const row = toExportRow(log);

        children.push(new Paragraph({
            spacing: { before: index === 0 ? 160 : 360, after: 160 },
            children: [
                new TextRun({
                    text: `${index + 1}. ${row.title || '(Untitled)'}`,
                    bold: true,
                    size: FONT_HEADING,
                    color: '1D95F3',
                }),
            ],
        }));

        children.push(createLogTable(row));
    });
}


async function writeWordAll(res, sections, filename) {
    const children = [
        new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 200 },
            children: [
                new TextRun({
                    text: 'All Logbooks',
                    bold: true,
                    size: FONT_TITLE,
                    color: '1D95F3',
                }),
            ],
        }),
        new Paragraph({
            spacing: { after: 200 },
            children: [
                new TextRun({
                    text: `Exported at ${formatDateTime(new Date())}`,
                    italics: true,
                    size: FONT_META,
                }),
            ],
        }),
    ];

    if (!sections.length) {
        children.push(new Paragraph({
            children: [
                new TextRun({
                    text: 'No logbooks were found.',
                    size: FONT_BODY,
                }),
            ],
        }));
    } else {
        sections.forEach((section, index) => {
            appendLogbookSection(children, section, index === 0);
        });
    }

    const doc = new Document({
        styles: {
            default: {
                document: {
                    styles: [{
                        id: 'Normal',
                        run: {
                            size: FONT_BODY,
                        },
                    }],
                },
            },
        },
        sections: [{
            properties: {},
            children,
        }],
    });

    const buffer = await Packer.toBuffer(doc);
    setDownloadHeaders(res, filename, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
    res.send(buffer);
}


function ensurePdfFonts() {
    if (!fs.existsSync(FONT_REGULAR)) {
        throw new Error(`PDF font not found: ${FONT_REGULAR}`);
    }
    if (!fs.existsSync(FONT_BOLD)) {
        throw new Error(`PDF font not found: ${FONT_BOLD}`);
    }
}


function createPdfDocument(res, filename) {
    ensurePdfFonts();
    setDownloadHeaders(res, filename, 'application/pdf');

    const doc = new PDFDocument({
        size: 'A4',
        margins: { top: 50, bottom: 50, left: 40, right: 40 },
        autoFirstPage: true,
        bufferPages: false,
    });

    doc.registerFont('NotoSans', FONT_REGULAR);
    doc.registerFont('NotoSans-Bold', FONT_BOLD);
    doc.pipe(res);
    return doc;
}


function pdfPageBottom(doc) {
    return doc.page.height - doc.page.margins.bottom;
}


function ensurePdfSpace(doc, neededHeight) {
    if (doc.y + neededHeight > pdfPageBottom(doc)) {
        doc.addPage();
    }
}


function drawPdfWrappedText(doc, text, x, y, width, options = {}) {
    const {
        font = 'NotoSans',
        fontSize = 11,
        color = '#000000',
        align = 'left',
        lineGap = 2,
    } = options;

    const content = text == null || text === '' ? ' ' : String(text);
    doc.font(font).fontSize(fontSize).fillColor(color);
    const height = doc.heightOfString(content, { width, align, lineGap });
    doc.text(content, x, y, { width, align, lineGap });
    return height;
}


function drawPdfTableRow(doc, label, value, labelWidth, valueWidth, options = {}) {
    const {
        labelFont = 'NotoSans-Bold',
        valueFont = 'NotoSans',
        fontSize = 11,
        padding = 6,
        borderColor = '#999999',
        labelBg = '#F5F5F5',
    } = options;

    const contentWidthLabel = labelWidth - padding * 2;
    const contentWidthValue = valueWidth - padding * 2;
    const labelText = label == null || label === '' ? ' ' : String(label);
    const valueText = value == null || value === '' ? ' ' : String(value);

    doc.font(labelFont).fontSize(fontSize);
    const labelHeight = doc.heightOfString(labelText, { width: contentWidthLabel, lineGap: 2 });
    doc.font(valueFont).fontSize(fontSize);
    const valueHeight = doc.heightOfString(valueText, { width: contentWidthValue, lineGap: 2 });
    const rowHeight = Math.max(labelHeight, valueHeight) + padding * 2;

    ensurePdfSpace(doc, rowHeight + 2);

    const x = doc.page.margins.left;
    const y = doc.y;

    doc.save();
    doc.rect(x, y, labelWidth, rowHeight).fillAndStroke(labelBg, borderColor);
    doc.rect(x + labelWidth, y, valueWidth, rowHeight).stroke(borderColor);
    doc.restore();

    drawPdfWrappedText(doc, labelText, x + padding, y + padding, contentWidthLabel, {
        font: labelFont,
        fontSize,
    });
    drawPdfWrappedText(doc, valueText, x + labelWidth + padding, y + padding, contentWidthValue, {
        font: valueFont,
        fontSize,
    });

    doc.y = y + rowHeight;
}


function drawPdfLogTable(doc, row) {
    const pageWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;
    const labelWidth = Math.floor(pageWidth * 0.24);
    const valueWidth = pageWidth - labelWidth;
    const fields = [
        ['Created At', row.createdAt],
        ['Author', row.author],
        ['Email', row.email],
        ['Category', row.category],
        ['Tags', row.tags],
        ['Title', row.title],
        ['Description', row.description],
        ['Attachments', row.attachments],
    ];

    for (const [label, value] of fields) {
        drawPdfTableRow(doc, label, value, labelWidth, valueWidth);
    }
}


function drawPdfDocumentTitle(doc, title) {
    ensurePdfSpace(doc, 40);
    doc.font('NotoSans-Bold').fontSize(18).fillColor('#1D95F3');
    doc.text(title || 'Log Export', { align: 'center' });
    doc.moveDown(0.4);
    doc.font('NotoSans').fontSize(11).fillColor('#333333');
    doc.text(`Exported at ${formatDateTime(new Date())}`, { align: 'left' });
    doc.moveDown(0.8);
}


function drawPdfLogbookHeading(doc, name) {
    ensurePdfSpace(doc, 36);
    doc.moveDown(0.4);
    doc.font('NotoSans-Bold').fontSize(16).fillColor('#1D95F3');
    doc.text(name || '(Untitled logbook)');
    const lineY = doc.y + 2;
    doc.moveTo(doc.page.margins.left, lineY)
        .lineTo(doc.page.width - doc.page.margins.right, lineY)
        .strokeColor('#1D95F3')
        .lineWidth(1)
        .stroke();
    doc.moveDown(0.8);
}


function drawPdfLogEntry(doc, log, index) {
    const row = toExportRow(log);
    ensurePdfSpace(doc, 28);
    doc.moveDown(0.3);
    doc.font('NotoSans-Bold').fontSize(13).fillColor('#1D95F3');
    doc.text(`${index + 1}. ${row.title || '(Untitled)'}`);
    doc.moveDown(0.3);
    drawPdfLogTable(doc, row);
}


function finalizePdf(doc, res) {
    return new Promise((resolve, reject) => {
        let settled = false;
        const done = () => {
            if (settled) return;
            settled = true;
            resolve();
        };

        doc.on('error', reject);
        if (res && typeof res.on === 'function') {
            res.on('finish', done);
            res.on('error', reject);
            // Some environments emit 'close' without 'finish'.
            res.on('close', done);
        } else {
            doc.on('end', done);
        }
        doc.end();
    });
}


async function writePdf(res, logs, filename, logbookName) {
    const doc = createPdfDocument(res, filename);
    drawPdfDocumentTitle(doc, logbookName || 'Log Export');

    if (!logs.length) {
        doc.font('NotoSans').fontSize(11).fillColor('#000000');
        doc.text('No logs matched the current filters.');
    } else {
        logs.forEach((log, index) => {
            drawPdfLogEntry(doc, log, index);
        });
    }

    await finalizePdf(doc, res);
}


async function writePdfAll(res, sections, filename) {
    const doc = createPdfDocument(res, filename);
    drawPdfDocumentTitle(doc, 'All Logbooks');

    if (!sections.length) {
        doc.font('NotoSans').fontSize(11).fillColor('#000000');
        doc.text('No logbooks were found.');
    } else {
        sections.forEach((section) => {
            drawPdfLogbookHeading(doc, section.name);
            if (!section.logs || !section.logs.length) {
                doc.font('NotoSans').fontSize(11).fillColor('#666666');
                doc.text('No logs.');
                doc.moveDown(0.5);
                return;
            }
            section.logs.forEach((log, index) => {
                drawPdfLogEntry(doc, log, index);
            });
        });
    }

    await finalizePdf(doc, res);
}


module.exports = {
    stripHtml,
    buildExportFilename,
    buildExportAllFilename,
    loadAttachmentNames,
    writeExcel,
    writeExcelAll,
    writeCsv,
    writeCsvAll,
    writeWord,
    writeWordAll,
    writePdf,
    writePdfAll,
};
