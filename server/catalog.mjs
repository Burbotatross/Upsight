// Fictional products and prices, not retailer inventory. Stable deterministic fixtures.
const styles = ['minimal','streetwear','classic','outdoor'];
const brands = ['Northline','Studio Vale','Field & Form','Common Thread','Harbour Works','Cedar Lane'];
const types = [
 ['Jackets','Utility jacket',['XS','S','M','L','XL']],['Tops','Relaxed tee',['XS','S','M','L','XL']],['Bottoms','Straight-leg trousers',['XS','S','M','L','XL']],['Footwear','Everyday sneakers',['6','7','8','9','10','11','12']],['Accessories','Canvas tote',['One size']],['Knitwear','Crewneck sweater',['XS','S','M','L','XL']]
];
const colors=['Black','Stone','Olive','Navy','Cream','Rust'];
export const catalog = Array.from({length:180},(_,i)=>{
 const [category,name,sizes]=types[i%types.length]; const n=Math.floor(i/6); const discounted=(n+i)%3===0; const price=24+((i*17+category.length*3)%137); const color=colors[(n+i)%6];
 return {id:`demo-${i+1}`,title:`${color} ${name}`,brand:brands[(n*3+i)%6],category,style:styles[(i+n)%4],color,condition:'Secondhand',price:discounted?Math.round(price*.65):price,currency:'CAD',sizes:i%11===0?null:sizes.filter((_,j)=>(i+j)%5!==0),audience:i%3===0?'mens':i%3===1?'womens':'unisex',source:'Demo resale catalog',evidence:'Fictional secondhand trial item · no verifiable comparison',synthetic:true,updatedAt:'2026-11-28T00:00:00Z'};
});
