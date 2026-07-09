const path = require('path');
const { google } = require('googleapis');

const SCOPES = ['https://www.googleapis.com/auth/drive.readonly'];

let driveClientPromise = null;

function resolveKeyPath() {
  const keyPath = process.env.GOOGLE_SERVICE_ACCOUNT_KEY_PATH || './service-account.json';
  return path.isAbsolute(keyPath) ? keyPath : path.resolve(__dirname, '../../', keyPath);
}

async function getDriveClient() {
  if (!driveClientPromise) {
    const auth = new google.auth.GoogleAuth({
      keyFile: resolveKeyPath(),
      scopes: SCOPES,
    });
    driveClientPromise = auth.getClient().then((authClient) => {
      return google.drive({ version: 'v3', auth: authClient });
    });
  }
  return driveClientPromise;
}

module.exports = { getDriveClient };
