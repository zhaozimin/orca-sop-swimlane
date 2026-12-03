/**
 * [INPUT]: 依赖 Orca 注入的 --orca-* 主题变量与 <html> 上的 light / dark 类
 * [OUTPUT]: 导出 CSS 字符串
 * [POS]: src/panel 的样式。「流程图」一段原样搬自 kit/flowchart.py 生成页面的样式，配色变量改接 Orca 主题；
 *        状态着色（绿 / 红 / 淡）叠在原样式之上。改原图样式要两边一起改
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
export const CSS = String.raw`
/* ===== 配色：结构色跟 Orca 主题，语义色（关卡红、主人黄、完成绿）自带 ===== */
:root{
  --ground:var(--orca-background,#EEF2F1); --sheet:var(--orca-card,#fff); --ink:var(--orca-foreground,#15211F);
  --dim:var(--orca-muted-foreground,#586663); --line:var(--orca-border,#D3DBD8); --soft:var(--orca-muted,#E4EAE8);
  --key:#0B5F6B; --key-soft:#DCEBEC; --gate:#D21A29; --gate-soft:#FBE5E6; --mine:#FFF3D6; --mine-line:#A86A00;
  --done:#2B8A3E; --done-soft:#CDEBD5; --act:#D21A29; --act-soft:#F7CFD2; --warn-soft:#FAEFD6;
  --sans:var(--orca-font-sans,"PingFang SC",system-ui,sans-serif);
}
html.dark{
  --key:#6CC5D1; --key-soft:#16343A; --gate:#FF6B76; --gate-soft:#3B191D; --mine:#33290F; --mine-line:#C98A1B;
  --done:#7CCB92; --done-soft:#1E3B27; --act:#FF6B76; --act-soft:#4A1D22; --warn-soft:#352A12; color-scheme:dark;
}
*{box-sizing:border-box}
html,body{height:100%}
body{margin:0;background:var(--ground);color:var(--ink);font:13px/1.6 var(--sans);display:flex;flex-direction:column;overflow:hidden}
button,select,input{font:inherit;color:inherit}

/* ===== 顶栏 ===== */
.top{display:flex;flex-direction:column;gap:6px;padding:8px 10px;border-bottom:1px solid var(--line);background:var(--sheet)}
.row{display:flex;align-items:center;gap:8px;min-width:0}
.row select{flex:1;min-width:0;border:1px solid var(--line);background:var(--ground);border-radius:var(--orca-radius,5px);padding:3px 6px}
.prog{display:flex;align-items:center;gap:6px;color:var(--dim);font-size:12px;white-space:nowrap}
.meter{width:72px;height:6px;border-radius:3px;background:var(--soft);overflow:hidden}
.meter i{display:block;height:100%;width:100%;background:var(--done);transform-origin:left;transition:transform .4s}
.leg{display:flex;gap:10px;align-items:center;color:var(--dim);font-size:12px}
.leg span{display:inline-flex;gap:4px;align-items:center}
.leg i{width:12px;height:9px;border-radius:2px;display:inline-block}
.sp{flex:1}
.zoom{display:flex;border:1px solid var(--line);border-radius:5px;overflow:hidden}
.zoom button{border:0;background:none;padding:1px 8px;cursor:pointer;font-size:12px;color:var(--dim)}
.zoom button.on{background:var(--ink);color:var(--ground)}
.err{background:var(--warn-soft);border-bottom:1px solid var(--line);padding:6px 10px;font-size:12px;white-space:pre-wrap}

/* ===== 画布 ===== */
.canvas{flex:1;overflow:auto;min-height:120px}
.empty{padding:24px 16px;color:var(--dim)}
.empty b{display:block;color:var(--ink);font-size:14px;margin-bottom:4px}

/* ---- 流程图（原样） ---- */
.flow{border:0;background:var(--sheet)}
.flow svg{display:block;width:100%;height:auto;font-family:var(--sans)}
.heads{position:sticky;top:0;z-index:5;display:grid;background:var(--ink)}
.heads button{min-width:0;border:0;background:none;color:var(--ground);font:600 12px var(--sans);padding:7px 2px;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.heads button:hover,.heads button.on{background:var(--key);color:var(--sheet)}
.heads button.mine{background:var(--mine-line);color:#fff}
.ph{fill:transparent}.ph:nth-of-type(odd){fill:color-mix(in srgb,var(--soft) 55%,transparent)}.ph.par{fill:var(--key-soft)}
.pn{font-size:14px;font-weight:700;fill:var(--dim)}
.ln{stroke:var(--line);stroke-width:1}.me-lane{fill:var(--mine);opacity:.45}
.e{fill:none;stroke-width:1.7}.e.go{stroke:var(--ink)}.e.back{stroke:var(--gate);stroke-dasharray:5 4}
.mk.go{fill:var(--ink)}.mk.back{fill:var(--gate)}
.lb{fill:var(--sheet);stroke:var(--line)}.lt{font-size:11.5px;fill:var(--ink)}.lt.back{fill:var(--gate)}
.bar{fill:var(--key)}.brt{font-size:13.5px;font-weight:700;fill:var(--sheet)}
.n{cursor:pointer}.n .box{fill:var(--sheet);stroke:var(--key);stroke-width:1.5}
.n .ft{fill:var(--soft)}.n .bd{fill:var(--key)}.n .bt{fill:var(--sheet);font-size:11.5px;font-weight:700}
.n .tt{font-size:13px;font-weight:700;fill:var(--ink)}.n .hw{font-size:11.5px;fill:var(--dim)}
.n .fo{font-size:11px;fill:var(--dim)}.n .fr{font-size:11px;font-weight:700;fill:var(--key)}
.n.me .box{fill:var(--mine);stroke:var(--mine-line)}.n.me .ft{fill:color-mix(in srgb,var(--mine-line) 20%,var(--sheet))}.n.me .bd{fill:var(--mine-line)}.n.me .bt{fill:#fff}
.n.gate .box{fill:var(--gate-soft);stroke:var(--gate);stroke-width:2.5}.n.gate .ft{fill:color-mix(in srgb,var(--gate) 18%,var(--sheet))}.n.gate .bd{fill:var(--gate)}.n.gate .fr{fill:var(--gate)}
.n.client .box{stroke:var(--dim);stroke-dasharray:4 3}
.n:hover .box{stroke-width:3}.n:focus-visible{outline:3px solid var(--key);outline-offset:2px}
.flow.only .n,.flow.only .e,.flow.only .lb,.flow.only .lt{opacity:.16}.flow.only .n.hit{opacity:1}

/* ---- 状态着色：盖在类型色之上 ---- */
.n.st-todo{opacity:.34;filter:grayscale(.85)}
.flow:not(.only) .e,.flow:not(.only) .lb,.flow:not(.only) .lt{opacity:.55}
.n.st-done .box{fill:var(--done-soft);stroke:var(--done);stroke-width:2.5}
.n.st-done .ft{fill:color-mix(in srgb,var(--done) 22%,var(--sheet))}
.n.st-done .bd,.n.st-done.me .bd{fill:var(--done)}
.n.st-done .fr{fill:var(--done)}
.n.st-act .box{fill:var(--act-soft);stroke:var(--act);stroke-width:3.5;animation:breathe 1.8s ease-in-out infinite}
.n.st-act .ft{fill:color-mix(in srgb,var(--act) 24%,var(--sheet))}
.n.st-act .bd,.n.st-act.me .bd{fill:var(--act)}
.n.st-act .fr{fill:var(--act)}
.n.sel .box{stroke:var(--ink);stroke-width:4}
@keyframes breathe{50%{stroke-width:1.5}}
@media (prefers-reduced-motion:reduce){.n.st-act .box{animation:none}}
.tagbg.done{fill:var(--done)}.tagbg.act{fill:var(--act)}
.tag{font-size:11px;font-weight:800;fill:#fff}

/* ===== 步骤卡 ===== */
.card{border-top:2px solid var(--ink);background:var(--sheet);padding:10px 12px 12px;max-height:52%;overflow:auto}
.card h4{margin:0 0 2px;font-size:14px;display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.pill{font-size:11px;font-weight:700;padding:0 7px;border-radius:9px;border:1px solid var(--line);color:var(--dim)}
.pill.done{background:var(--done);border-color:var(--done);color:#fff}
.pill.act{background:var(--act);border-color:var(--act);color:#fff}
.who{color:var(--dim);font-size:12px;margin:0 0 6px;overflow-wrap:anywhere}
.card p{margin:4px 0}
.chk{list-style:none;padding:0;margin:4px 0 8px}
.chk li{display:flex;gap:8px;align-items:flex-start;padding:4px 0;border-bottom:1px dashed var(--line)}
.chk input{margin-top:3px;width:15px;height:15px;accent-color:var(--done);flex:none}
.chk .t{overflow-wrap:anywhere}
.chk li.ok .t{color:var(--dim);text-decoration:line-through}
.auto{font-size:10.5px;font-weight:700;color:var(--key);border:1px solid var(--key);border-radius:3px;padding:0 4px;margin-left:4px;white-space:nowrap}
.why{display:block;color:var(--act);font-size:11.5px;text-decoration:none}
.say{display:grid;gap:5px;margin:6px 0}
.say label{display:flex;gap:6px;align-items:center}
.say input[type=text]{border:1px solid var(--line);background:var(--ground);padding:3px 7px;border-radius:4px;min-width:0;flex:1}
.send{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-top:6px;padding:7px 9px;border-radius:6px;background:var(--soft)}
.send q{font-weight:700;quotes:"「" "」";overflow-wrap:anywhere}
.send.armed{background:var(--done-soft);border:1px solid var(--done)}
.send.fail{background:var(--act-soft);border:1px solid var(--act)}
.send button{border:1px solid var(--ink);background:var(--sheet);padding:1px 9px;border-radius:4px;cursor:pointer;font-size:12px}
.send button.go{background:var(--ink);color:var(--ground)}
.dim{color:var(--dim)}
`
