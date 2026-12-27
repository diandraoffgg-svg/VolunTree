// A compact version of the VolunTree bird. The leaf doubles as the moving wing.
export function Bird({className=""}) {
  return <svg className={className} width="42" height="42" viewBox="0 0 48 48" aria-hidden="true" fill="none">
    <path d="M22 34l-3 8m9-10 1 10m-14 0h6m5 0h6" stroke="#423322" strokeWidth="2" strokeLinecap="round"/>
    <path d="M4 40l5-17 13-5C31 5 38 8 46 14l-7 3C34 27 32 37 16 35Z" fill="#f0f3bf" stroke="#526933" strokeWidth="2" strokeLinejoin="round"/>
    <circle cx="35" cy="14" r="2" fill="#362f22"/>
    <g data-wing="">
      <path d="M26 33C8 36 3 24 4 4c12 12 23 12 22 29Z" fill="#a2b447" stroke="#526933" strokeWidth="1.6"/>
      <path d="M8 13q4 14 19 20m-12-9 2-7m2 12-8-1" stroke="#423322" strokeWidth="1.7" strokeLinecap="round"/>
    </g>
  </svg>;
}

function Blossom({x,y,r}) {
  return <g transform={`translate(${x} ${y}) scale(${r})`}>
    <path d="M-3 2Q-38-4-34-31Q-8-29-3 2M4 2Q26-23 38-10Q26 9 4 2" fill="#83934c"/>
    {[0,72,144,216,288].map(angle=><ellipse key={angle} transform={`rotate(${angle})`} cx="0" cy="-9" rx="7.5" ry="11" fill="#fff5d9" stroke="#d8c59c" strokeWidth=".8"/>)}
    <circle r="5.5" fill="#dda347"/>
  </g>;
}

// Keep artwork and photograph in one coordinate system during parallax.
export function Branch({side}) {
  const hero=side==="hero";
  return <div aria-hidden="true" className={(hero?"hero-branch":"branch branch-"+side)+" pointer-events-none select-none"}>
    <img className="block w-full h-auto" src="../assets/images/hero/branch.webp" alt="" loading={hero?"eager":"lazy"}/>
    <svg viewBox="0 0 850 567" className="absolute inset-0 h-full w-full overflow-visible" fill="none">
      {side!=="left" && <g transform="translate(384 154) scale(2.8)"><Bird/></g>}
      <Blossom x={274} y={154} r={1.12}/><Blossom x={315} y={175} r={.72}/>
      <Blossom x={577} y={321} r={.8}/><Blossom x={620} y={365} r={1.1}/>
      {side==="left" && <Blossom x={535} y={305} r={.55}/>}
    </svg>
  </div>;
}
export function Boughs(){return <><Branch side="left"/><Branch side="right"/></>}
