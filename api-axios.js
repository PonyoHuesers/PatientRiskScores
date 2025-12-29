const axios = require('axios');
const axiosRetry = require('axios-retry').default;

const client = axios.create();
const clientRetryOnStatusCodes = [429, 500, 502, 503];

axiosRetry(client, {
  retries: 10, 
  retryDelay: (retryCount) => {
    console.log('retrying: ', retryCount);
    return 6000;
  },
  retryCondition: (err) => {
    return (clientRetryOnStatusCodes.indexOf(err.response.status) > -1);
  },
});

module.exports = {
  client
}