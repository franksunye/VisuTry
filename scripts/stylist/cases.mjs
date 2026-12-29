// Manually enumerated oracle. Never derive these IDs from the implementation.
const ids = s => s ? s.split(' ').map(n=>'F'+n.padStart(2,'0')) : []
const usd = maxPrice => ({maxPrice,currency:'usd'})
const office = {style:'office'}, narrow = {widthClass:'narrow'}
const measured = {faceShape:'round',preferredWidthClass:'narrow',geometryQualityScore:90}
const weak = {faceShape:'square',faceShapeConfidence:0.1,geometryQualityScore:12}
export const cases=[]
function add(prompt,required,allowed,expectedCount,options={}) {
  const {campaign,signals={},preferred={},status='MATCH'}=options
  cases.push({
    id:'Q'+String(cases.length+1).padStart(2,'0'),prompt,
    request:{merchantId:'atelier',required,preferred,signals,allowedFrameIds:campaign===undefined?undefined:ids(campaign)},
    allowed:ids(allowed),expectedCount,status,
    evidence:['shape','color','material','styleTags','widthClass','frameWidthMm','weightGrams','price','currency'],
    forbidden:['guaranteed fit','medical advice','availability inference','assumed missing facts'],
  })
}
add('窄版办公，150美元以内，重不超过20克',{...office,...narrow,...usd(15000),maxWeightGrams:20},'1 2 3 4',3,{signals:measured})
add('相同偏好，改到120美元',{...office,...narrow,...usd(12000),maxWeightGrams:20},'1 2 3',2,{signals:measured})
add('窄版办公，89美元封顶',{...office,...narrow,...usd(8900)},'1',1)
add('窄版金色，70欧元封顶',{...narrow,color:'gold',currency:'eur',maxPrice:7000},'29',1)
add('美元60以内，可无购买链接',usd(6000),'32',1)
add('美元62，不能误用欧元',usd(6200),'31 32',2)
add('美元75以内，不能补到三款以上',usd(7500),'12 20 21 31 32',3)
add('金色办公，不限预算',{...office,color:'gold'},'2 3 19 27 29',3)
add('蓝色办公，不限预算可缺价',{...office,color:'blue'},'6 30',2)
add('蓝色办公，限120美元',{...office,color:'blue',...usd(12000)},'6',1)
add('红色猫眼',{shape:'cat-eye',color:'red'},'8',1)
add('同款猫眼两色只选一款',{shape:'cat-eye'},'8 9',1,{campaign:'8 9 33 35'})
add('黑色优先，猫眼去重',{shape:'cat-eye'},'8 9 19 24 28',3,{preferred:{color:'black'}})
add('宽版钛框',{widthClass:'wide',material:'titanium'},'18 22',2)
add('钛框，优先办公',{material:'titanium'},'1 2 4 13 18 19 22 25',3,{preferred:office})
add('钛框，150美元封顶',{material:'titanium',...usd(15000)},'1 2 4 22',3)
add('大胆红色不得带入未审核商品',{style:'bold',color:'red'},'8 16 20',3)
add('宽版休闲',{widthClass:'wide',style:'casual'},'10 11 22',3)
add('圆框，弱人脸信号',{shape:'round'},'5 12 13 21 29',3,{signals:weak})
add('圆框，偏好休闲',{shape:'round'},'5 12 13 21 29',3,{preferred:{style:'casual'}})
add('醋酸材质，黑色',{color:'black',material:'acetate'},'9 15 21 26',3)
add('宽版飞行员',{widthClass:'wide',shape:'aviator'},'7 11 18',3)
add('方框，130美元以内',{shape:'square',...usd(13000)},'10 16',2)
add('椭圆，100美元以内',{shape:'oval',...usd(10000)},'14 20 32',3)
add('金属矩形，需知道宽度，不超过138毫米',{material:'metal',shape:'rectangle',maxWidthMm:138},'6 17 30',3)
add('宽度144到145毫米',{minWidthMm:144,maxWidthMm:145},'7 10 18 23 28',3)
add('宽度128毫米，颜色去重',{minWidthMm:128,maxWidthMm:128},'1 2',1)
add('不超过13克，不接受未知重量',{maxWeightGrams:13},'13',1)
add('16克以内，优先银色',{maxWeightGrams:16},'1 2 13 19 25',3,{preferred:{color:'silver'}})
add('窄版，颜色优先红色',narrow,'1 2 3 4 5 13 16 20 24 29 30',3,{preferred:{color:'red'}})
add('蓝色，优先钛框',{color:'blue'},'6 12 22 24 30',3,{preferred:{material:'titanium'}})
add('金属，80美元封顶',{material:'metal',...usd(8000)},'12 17 20 31 32',3)
add('矩形，需120美元内',{shape:'rectangle',...usd(12000)},'1 2 6 17 23 31',3)
add('活动仅两款，跨店商品不可进入',{},'3 17',2,{campaign:'3 17 35'})
add('活动内推荐三款，不含下架',{},'4 8 11',3,{campaign:'4 8 11 34'})
add('活动内按宽度和预算筛选',{...narrow,...usd(12000)},'1 3',2,{campaign:'1 3 4 6 30 33'})
add('活动内缺价、混币和失效地址',usd(15000),'32',1,{campaign:'29 30 32 33'})
add('活动内金色优先，弱信号',{},'3 4 7 9',3,{campaign:'3 4 7 9',signals:weak,preferred:{color:'gold'}})
add('活动内无偏好，含断链和待审核',{},'12 21 32',3,{campaign:'12 21 32 33 36'})
add('活动内仅一款，不用其他商品补齐',{},'23',1,{campaign:'23'})
const none={status:'NO_MATCH'}, clarify={status:'CLARIFY'}
add('全店预算低于最低价',usd(5999),'',0,none)
add('币种未说明',{maxPrice:15000},'',0,clarify)
add('宽度区间冲突',{minWidthMm:135,maxWidthMm:129},'',0,clarify)
add('负预算',usd(-1),'',0,clarify)
add('仅活动内，欧元不可作为美元',usd(10000),'',0,{...none,campaign:'29 30 35'})
add('必须小于12克',{maxWeightGrams:11.9},'',0,none)
add('严格需要宽度，活动内缺宽度',{minWidthMm:120},'',0,{...none,campaign:'31'})
add('活动内只有其他租户和下架、审核中及断链',{},'',0,{status:'CATALOG_UNAVAILABLE',campaign:'33 34 35 36'})
add('空活动不能退回全店',{},'',0,{status:'CATALOG_UNAVAILABLE',campaign:''})
add('金色矩形限90美元，不换成黑色',{color:'gold',shape:'rectangle',...usd(9000)},'',0,none)
