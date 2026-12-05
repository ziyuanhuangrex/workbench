"""Render the complete, unchanged sample source as a two-page code PDF."""

import sys
from pathlib import Path

import reportlab
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib.colors import HexColor
from reportlab.lib.pagesizes import letter
from reportlab.pdfbase.pdfmetrics import stringWidth
from reportlab.pdfgen import canvas


def render(output: Path) -> None:
    fonts = Path(reportlab.__file__).parent / "fonts"
    pdfmetrics.registerFont(TTFont("SampleSans", str(fonts / "Vera.ttf")))
    pdfmetrics.registerFont(TTFont("SampleSansBold", str(fonts / "VeraBd.ttf")))
    root = Path(__file__).resolve().parents[2]
    source = root / "src/utils/filterKnowledgePackages.js"
    lines = source.read_text(encoding="utf-8").splitlines()
    split = lines.index("  return packages.filter((item) => {")
    pages = [lines[:split], lines[split:]]
    font_size, leading = 9.5, 11.4
    for page in pages:
        if len(page) > 58:
            raise ValueError("Source no longer fits the two-page layout.")
        for line in page:
            if not line.isascii():
                raise ValueError("The sample must use English/ASCII text.")
            if stringWidth(line, "Courier", font_size) > 510:
                raise ValueError(f"Source line is too wide: {line}")

    output.parent.mkdir(parents=True, exist_ok=True)
    pdf = canvas.Canvas(str(output), pagesize=letter)
    pdf.setTitle("Ziyuan Huang - Knowledge Package Filtering - Code Sample")
    pdf.setAuthor("Ziyuan Huang")
    pdf.setSubject("Complete JavaScript module from Manufacturing Knowledge Workbench")
    line_number = 1
    for page_number, page in enumerate(pages, start=1):
        pdf.setFillColor(HexColor("#162F40"))
        pdf.setFont("SampleSansBold", 16)
        pdf.drawString(40, 758, "Knowledge Package Filtering")
        pdf.setFont("SampleSans", 9)
        pdf.drawString(40, 742, "Ziyuan Huang  |  Manufacturing Knowledge Workbench  |  JavaScript")
        pdf.setStrokeColor(HexColor("#C9D3DA"))
        pdf.line(40, 732, 572, 732)
        y = 716
        for line in page:
            pdf.setFont("Courier", 7)
            pdf.setFillColor(HexColor("#7A8790"))
            pdf.drawRightString(50, y, str(line_number))
            pdf.setFont("Courier", font_size)
            color = "#35685B" if line.lstrip().startswith("//") else "#16232D"
            pdf.setFillColor(HexColor(color))
            pdf.drawString(60, y, line)
            if line.startswith("// Repository:"):
                pdf.linkURL(
                    "https://github.com/ziyuanhuangrex/workbench",
                    (60, y - 2, 60 + stringWidth(line, "Courier", font_size), y + 9),
                    relative=0,
                )
            y -= leading
            line_number += 1
        pdf.setStrokeColor(HexColor("#C9D3DA"))
        pdf.line(40, 46, 572, 46)
        pdf.setFillColor(HexColor("#526370"))
        pdf.setFont("SampleSans", 8)
        pdf.drawString(40, 32, "src/utils/filterKnowledgePackages.js  |  Complete source module")
        pdf.drawRightString(572, 32, f"{page_number} / 2")
        pdf.showPage()
    pdf.save()


if __name__ == "__main__":
    if len(sys.argv) != 2:
        raise SystemExit("Usage: python render_sample.py OUTPUT.pdf")
    render(Path(sys.argv[1]))
