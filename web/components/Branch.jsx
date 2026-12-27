// The transparent atlas has resting, blinking and listening poses plus one orchid twig.
export function Bird({className=""}) {
  return <span aria-hidden="true" className={`sparrow block shrink-0 ${className}`}/>;
}

export function Branch({side}) {
  const hero=side==="hero";
  return <div aria-hidden="true" className={(hero?"hero-branch":"branch branch-"+side)+" pointer-events-none select-none"}>
    <img className="block w-full h-auto" src="../assets/images/hero/branch.webp" alt="" loading={hero?"eager":"lazy"}/>
    {side==="right"
      ? <span className="orchid-twig absolute"/>
      : <Bird className="perched absolute"/>}
  </div>;
}
export function Boughs(){return <><Branch side="left"/><Branch side="right"/></>}
