const fs=require('fs');
if(!fs.existsSync('out/login/index.html'))throw new Error('Login HTML missing');
fs.copyFileSync('out/login/index.html','out/auth-login.html');
console.log('Static authentication HTML entrypoint prepared');
