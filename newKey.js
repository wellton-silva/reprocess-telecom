const username = '3cf434f78ba340f0a2f9764629962e2a'; 
const password = 'SqPpapx1VfGjPAhpnqF8opT6DnrfTVsS2lDr0a6g'; 
const credentials = `${username}:${password}`; 
const authToken = Buffer.from(credentials).toString('base64'); 
console.log(authToken)
