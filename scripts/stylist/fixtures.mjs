// Offline synthetic variants: model, shape, color, material, style, width class, mm, grams, cents.
const rows = `
Ellis rectangle black titanium office narrow 128 15 8900
Ellis rectangle gold titanium office narrow 128 15 9900
Harper oval gold metal office narrow 130 18 11900
Morgan square silver titanium office narrow 132 19 15000
Milo round brown acetate office narrow 129 24 16500
Clyde rectangle blue metal office medium 136 21 12000
August aviator silver metal office wide 144 25 9200
Luna cat-eye red acetate bold medium 135 24 8500
Luna cat-eye black acetate bold medium 135 24 8800
Miles square brown acetate casual wide 145 29 9800
Kite aviator gold metal casual wide 146 23 11600
Oak round blue metal casual medium 136 20 7500
Robin round silver titanium casual narrow 127 13 15800
Cedar oval brown acetate casual medium 137 28 8300
Quinn rectangle black acetate bold wide 148 31 12300
Riley square red metal bold narrow 131 22 9500
Reed rectangle silver metal casual medium 138 21 8000
Lee aviator black titanium bold wide 145 17 18500
Juno cat-eye gold titanium office medium 134 16 15500
Dawn oval red metal bold narrow 129 21 7200
Lake round black acetate casual medium 138 24 6800
Stone square blue titanium casual wide 143 20 14900
Moon rectangle brown metal office wide 145 23 10300
Orchid cat-eye blue metal casual narrow 130 20 8700
Sky aviator silver titanium bold medium 139 16 17500
Rio oval black acetate office medium 137 25 11300
Atlas square gold metal office medium 138 23 13500
Mira cat-eye brown acetate bold wide 144 30 10500
Ivy round gold metal office narrow 130 18 7000
Lane rectangle blue metal office narrow 129 18 -
Finch rectangle black metal casual - - - 6200
Peak oval silver metal casual medium 136 21 6000
Pine rectangle gold metal office narrow 130 17 4900
Elm square red metal bold medium 136 18 4900
Muse oval black metal office medium 136 18 4900
Orion round red metal casual medium 136 18 4900
`.trim().split('\n')

export const catalog = rows.map((line,i)=>{
  const [modelId,shape,color,material,style,width,mm,grams,cents]=line.split(' ')
  const n=i+1, id='F'+String(n).padStart(2,'0')
  return {
    id, sku:id, modelId, name:modelId+' '+color, merchantId:n===35?'other':'atelier',
    source:'MANUAL', status:n===34?'ARCHIVED':'ACTIVE', enrichmentStatus:n===36?'PENDING':'APPROVED',
    shape,color,material,styleTags:[style],widthClass:width==='-'?null:width,
    frameWidthMm:mm==='-'?null:Number(mm),weightGrams:grams==='-'?null:Number(grams),
    price:cents==='-'?null:Number(cents),currency:n===29?'eur':'usd',
    imageUrl:'https://images.example.org/'+id+'.jpg',
    productUrl:n===32?null:n===33?'broken-link':'https://shop.example.org/'+id,
  }
})
