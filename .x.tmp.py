exec(open('.lib.tmp.py',encoding='utf8').read())
ed('src/components/common/CustomSelect.tsx',[
 (re.compile(r"                    onMouseEnter=\{\(e\) => \{\n                      if \(!isSelected\).*?\n                    \}\}\n                    onMouseLeave=.*?\n                    \}\}\n",re.S),"                    onMouseEnter={(e) => {\n                      e.currentTarget.style.background = 'var(--hairline)';\n                    }}\n                    onMouseLeave={(e) => {\n                      e.currentTarget.style.background = 'transparent';\n                    }}\n"),
])
