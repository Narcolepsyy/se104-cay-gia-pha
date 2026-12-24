"""Tạo lại các file phông trong thư mục này từ bản gốc của @fontsource/be-vietnam-pro.

Bản gốc không có chữ số rộng bằng nhau (tnum), nên số trong bảng không thẳng cột.
Script thêm tính năng đó, còn nét chữ giữ nguyên.

    pip install fonttools brotli
    npm pack @fontsource/be-vietnam-pro && tar xf fontsource-be-vietnam-pro-*.tgz
    python them-so-deu-cot.py package/files .
"""

import shutil
import sys
from pathlib import Path

from fontTools.otlLib.builder import buildLookup, buildSingleSubstSubtable
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont
from fontTools.ttLib.tables import otTables

DIGIT_WIDTH = {400: 680, 500: 685, 600: 692, 700: 700}

source, target = Path(sys.argv[1]), Path(sys.argv[2])
for weight, width in DIGIT_WIDTH.items():
    vietnamese = f"be-vietnam-pro-vietnamese-{weight}-normal.woff2"
    shutil.copy(source / vietnamese, target / vietnamese)

    latin = f"be-vietnam-pro-latin-{weight}-normal.woff2"
    font = TTFont(source / latin)
    glyphs = font.getGlyphSet()
    names = [font.getBestCmap()[ord(digit)] for digit in "0123456789"]
    for name in names:
        advance, bearing = font["hmtx"][name]
        shift = round((width - advance) / 2)
        pen = TTGlyphPen(glyphs)
        pen.addComponent(name, (1, 0, 0, 1, shift, 0))
        font["glyf"][f"{name}.tnum"] = pen.glyph()
        font["hmtx"][f"{name}.tnum"] = (width, bearing + shift)

    gsub = font["GSUB"].table
    gsub.LookupList.Lookup.append(
        buildLookup([buildSingleSubstSubtable({name: f"{name}.tnum" for name in names})])
    )
    record = otTables.FeatureRecord()
    record.FeatureTag = "tnum"
    record.Feature = otTables.Feature()
    record.Feature.FeatureParams = None
    record.Feature.LookupListIndex = [len(gsub.LookupList.Lookup) - 1]
    # Danh sách phải xếp theo tên; tnum đứng sau mọi tính năng có sẵn nên các số thứ tự cũ còn đúng
    gsub.FeatureList.FeatureRecord.append(record)
    index = len(gsub.FeatureList.FeatureRecord) - 1
    for script in gsub.ScriptList.ScriptRecord:
        languages = [entry.LangSys for entry in script.Script.LangSysRecord]
        for language in [script.Script.DefaultLangSys, *languages]:
            if language:
                language.FeatureIndex.append(index)
    font.save(target / latin)
