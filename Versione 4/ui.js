/* Web Node — struttura e stile della finestra. */
window.WebNodeUI = {
  html: `
<div id="vpanel">
  <div class="vbar">
    <div class="vicons vcontrols">
      <button type="button" class="vicon" id="vclose" title="Chiudi" aria-label="Chiudi"><svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><circle cx="7" cy="7" r="5" fill="currentColor"/></svg></button>
      <button type="button" class="vicon" id="vtri" title="Espandi o richiudi la mappa" aria-label="Espandi o richiudi la mappa"><svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M7 2 L13 12 L1 12 Z" fill="currentColor"/></svg></button>
      <button type="button" class="vicon" id="vfull" title="Dividi lo schermo: sito e mappa" aria-label="Dividi lo schermo: sito e mappa"><svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><rect x="2" y="2" width="10" height="10" fill="currentColor"/></svg></button>
      <button type="button" class="vicon zoom" id="switchside" hidden><svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M12 7H2M6 3L2 7L6 11" fill="none" stroke="currentColor" stroke-width="2.5"/></svg></button>
    </div>
    <div class="vicons vzoom">
      <button type="button" class="vicon zoom" id="zoomin" title="Ingrandisci" aria-label="Ingrandisci"><svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M3 7H11M7 3V11" stroke="currentColor" stroke-width="3"/></svg></button>
      <button type="button" class="vicon zoom" id="zoomout" title="Riduci" aria-label="Riduci"><svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M3 7H11" stroke="currentColor" stroke-width="3"/></svg></button>
    </div>
    <span class="vaddr"></span>
  </div>
  <div id="viewport"><svg id="vmap" viewBox="0 0 760 560" role="group" aria-label="Mappa del sito"></svg></div>
  <div class="vfoot">
    <div class="vsearch"><input id="vq" type="text" autocomplete="off" spellcheck="false" placeholder="Sai già cosa cercare?" aria-label="Cerca nella mappa" aria-describedby="vpath"></div>
    <div id="vstatus"><button type="button" id="vpath" aria-live="polite"></button><span id="vscan"></span></div>
  </div>
</div>
<div id="closeprompt" hidden><span>chiudere web Node?</span><button type="button" id="closeyes" aria-label="Sì, chiudi Web Node">Sì</button><button type="button" id="closeno" aria-label="No, mantieni Web Node aperto">No</button></div>`,

  css: `
/* Il sito può avere regole che valgono per ogni elemento (cursore nascosto,
   trasparenze, transizioni): non devono arrivare qui. */
:host{all:initial;display:block!important;position:fixed!important;z-index:2147483647!important;color-scheme:dark;cursor:default!important;opacity:1!important;visibility:visible!important;pointer-events:auto!important;transform:none!important;filter:none!important;transition:none!important;animation:none!important}
*{box-sizing:border-box}
[hidden]{display:none!important}
#shell{all:initial;box-sizing:border-box;display:block;cursor:default;position:relative;width:100%;height:100%;min-width:280px;min-height:280px;background:#1b1a19;border:1px solid #45443f;border-radius:10px;overflow:hidden;resize:both;box-shadow:0 12px 40px #0007}
#shell.split{border-radius:16px;resize:none;box-shadow:0 8px 28px #0003;min-width:0;min-height:0}
#vpanel{display:flex;flex-direction:column;width:100%;height:100%;min-width:0;overflow:hidden;border-radius:inherit;background:#1b1a19;font-family:Helvetica,Arial,sans-serif;line-height:1.2}

.vbar{flex:none;display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);align-items:center;gap:8px;padding:12px;cursor:move;user-select:none;touch-action:none}
.split .vbar{cursor:default}
.vicons{display:flex;flex:none;align-items:center;gap:5px}
.vcontrols{justify-self:start;gap:2px}
.vzoom{justify-self:center}
.vaddr{display:block;width:100%;min-width:0;justify-self:end;text-align:right;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:12px;font-weight:500;color:#fff}
.vicon{appearance:none;display:inline-flex;align-items:center;justify-content:center;padding:4px;border:0;background:none;color:#76766f;cursor:pointer;transition:color .2s ease}
.vicon:hover,.vicon.on,.vicon.zoom{color:#b62118}
.vicon:focus-visible,#vpath:focus-visible{outline:1px solid #b62118}

#viewport{position:relative;flex:1;min-height:0;overflow:hidden}
#vmap{display:block;width:100%;height:100%;background:#1b1a19}
.edge{stroke:#76766f;stroke-width:1.25;stroke-linecap:round;transition:stroke .3s,stroke-width .3s,opacity .3s}
.edge.hot{stroke:#fff;stroke-width:2}
.edge.redhot{stroke:#b62118;stroke-width:2.5}
.edge.hid{opacity:0}
.hit,.halo{fill-opacity:1;cursor:pointer;pointer-events:all}
.hit{fill:none}
.hit.hid,.halo.hid{pointer-events:none}
.dot{cursor:pointer;outline:none;transform-box:fill-box;transform-origin:center;transition:transform .2s ease-out,opacity .3s ease,stroke .3s,fill .2s}
.dot.filled{fill:#fff;stroke:#fff;stroke-width:1.5}
.dot.outline{fill:#1b1a19;stroke:#fff;stroke-width:1.5}
.dot.group{stroke-dasharray:2.5 2.5}
.dot.more{stroke:#76766f}
.dot.redpath{stroke:#b62118;stroke-width:2}
.dot.dim{stroke:#76766f}
.dot.holds{fill:#5c1511}
.dot.here{fill:#b62118;stroke:#fff;stroke-width:2}
.dot.hid{opacity:0;pointer-events:none}
.dot.over{fill:#b62118;stroke:#b62118;transform:scale(1.4)}
.dot.here.over{stroke:#fff}
.dot.home.over{fill:#fff;stroke:#fff}
.nlbl{font:11.5px "Helvetica Neue",Helvetica,Arial,sans-serif;fill:#bdbcb8;pointer-events:none;transition:fill .3s ease}
.nlbl.off{fill:#8f8e88}
.nlbl.bright{fill:#fff}
.under{stroke:#b62118;stroke-width:1.8;stroke-linecap:round;pointer-events:none}

.vfoot{flex:none;padding:10px 12px}
.vsearch{display:flex;align-items:center;width:100%;height:34px;padding:0 12px;background:#2a2927}
.vsearch input{cursor:text;appearance:none;flex:1;width:100%;min-width:0;height:100%;margin:0;padding:0;border:0;border-radius:0;outline:0;box-shadow:none;background:transparent;font:12px Helvetica,Arial,sans-serif;color:#fff}
.vsearch input::placeholder{color:#8f8e88}
#vstatus{display:flex;align-items:center;gap:12px;height:14px;margin-top:6px;font-size:11px;color:#8f8e88}
#vpath{appearance:none;flex:1;min-width:0;padding:0;border:0;background:none;font:inherit;color:inherit;text-align:left;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;cursor:pointer}
#vscan{flex:none}

#closeprompt{position:absolute;left:10px;right:10px;bottom:80px;display:grid;grid-template-columns:28px 28px;justify-content:center;justify-items:center;gap:10px 12px;padding:10px;background:#1b1a19;color:#fff;font:13px Helvetica,Arial,sans-serif}
#closeprompt>span{grid-column:1/-1;white-space:nowrap;text-align:center}
#closeyes,#closeno{appearance:none;width:28px;height:28px;padding:0;border:0;border-radius:50%;background:#b62118;color:#fff;font:11px Helvetica,Arial,sans-serif;cursor:pointer}
`
};
