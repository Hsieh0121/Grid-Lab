export function el<K extends keyof HTMLElementTagNameMap>(tag:K,options:Partial<NoInfer<HTMLElementTagNameMap[K]>>={}): HTMLElementTagNameMap[K] {
  return Object.assign(document.createElement(tag),options);
}
export function select<T extends string>(label:string,options:readonly (readonly [T,string,boolean?])[],value:T,change:(value:T)=>void) {
  const input=el('select');
  for(const [key,name,disabled] of options) input.append(el('option',{value:key,textContent:name,disabled:!!disabled}));
  input.value=value;
  input.onchange=()=>change(input.value as T);
  const wrapper=el('label',{className:'select-row'});
  wrapper.append(el('span',{textContent:label}),input);
  return wrapper;
}
export function check(label:string,value:boolean,change:(value:boolean)=>void) {
  const input=el('input',{type:'checkbox',checked:value});
  const wrapper=el('label',{className:'check'});
  input.onchange=()=>change(input.checked);
  wrapper.append(input,label);
  return wrapper;
}
export function field(label:string,type:string,value:string,change:(value:string)=>void) {
  const wrapper=el('label',{className:'field'});
  const input=el('input',{type,value,maxLength:20});
  input.oninput=()=>change(input.value);
  wrapper.append(label,input);
  return wrapper;
}

type SliderSpec={min:number;max:number;low:number;high:number;step:number;unit:string};
export function slider(label:string,value:number,spec:SliderSpec,change:(value:number)=>void,invalid:(error:string)=>void) {
  const wrapper=el('div',{className:'slider'});
  const {min,max,low,high,step,unit}=spec;
  const range=el('input',{type:'range',min:String(low),max:String(high),step:String(step)});
  const entry=el('input',{type:'number',min:String(min),max:String(max),step:Number.isInteger(step)&&step===1?'1':'any',value:String(value)});
  const output=el('div',{className:'number'});
  const title=el('span',{textContent:label});
  let current=value;
  range.setAttribute('aria-label',label+' slider');
  entry.setAttribute('aria-label',label);
  range.value=String(value);
  range.oninput=()=>{
    current=range.valueAsNumber;
    entry.value=range.value;
    entry.removeAttribute('aria-invalid');
    invalid('');
    change(current);
  };
  entry.oninput=()=>{
    if(!entry.validity.valid||!Number.isFinite(entry.valueAsNumber)) {
      entry.setAttribute('aria-invalid','true');
      invalid(`${label} must be ${min}–${max} ${unit}.`);
      return;
    }
    entry.removeAttribute('aria-invalid');
    current=entry.valueAsNumber;
    range.value=entry.value;
    invalid('');
    change(current);
  };
  entry.onblur=()=>{
    if(entry.getAttribute('aria-invalid')) {
      entry.value=String(current);
      entry.removeAttribute('aria-invalid');
      invalid('');
    }
  };
  output.append(entry,el('span',{textContent:unit}));
  wrapper.append(title,range,output);
  return wrapper;
}
