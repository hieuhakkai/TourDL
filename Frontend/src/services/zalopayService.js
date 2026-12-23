const axios = require('axios');
const crypto = require('crypto');
const moment = require('moment-timezone');

const DEFAULT_CREATE_ENDPOINT = 'https://sb-openapi.zalopay.vn/v2/create';
const DEFAULT_QUERY_ENDPOINT = 'https://sb-openapi.zalopay.vn/v2/query';

// Thông tin ứng dụng Sandbox công khai chính thức từ tài liệu ZaloPay OpenAPI v2
const DEFAULT_SANDBOX_APP_ID = '2554';
const DEFAULT_SANDBOX_KEY1 = 'sdngKKJmqEMzvh5QQcdD2A9XBSKUNaYn';
const DEFAULT_SANDBOX_KEY2 = 'trMrHtvjo6myautxDUiAcYsVtaeQ8nhf';

const getZaloPayConfig = () => {
  const envAppId = process.env.ZALOPAY_APP_ID;
  const envKey1 = process.env.ZALOPAY_KEY1;
  const envKey2 = process.env.ZALOPAY_KEY2;
  const hasValidEnvKeys =
    envAppId &&
    envAppId !== 'your_zalopay_app_id' &&
    envKey1 &&
    envKey1 !== 'your_zalopay_key1' &&
    envKey2 &&
    envKey2 !== 'your_zalopay_key2';

  return {
    app_id: hasValidEnvKeys ? envAppId : DEFAULT_SANDBOX_APP_ID,
    key1: hasValidEnvKeys ? envKey1 : DEFAULT_SANDBOX_KEY1,
    key2: hasValidEnvKeys ? envKey2 : DEFAULT_SANDBOX_KEY2,
    endpoint: process.env.ZALOPAY_ENDPOINT || DEFAULT_CREATE_ENDPOINT,
    query_endpoint: process.env.ZALOPAY_QUERY_ENDPOINT || DEFAULT_QUERY_ENDPOINT,
    mode: (process.env.ZALOPAY_MODE || 'sandbox').toLowerCase(),
  };
};

const isMockZaloPay = () => {
  const cfg = getZaloPayConfig();
  return cfg.mode === 'mock';
};

const generateAppTransId = () => {
  const datePrefix = moment().tz('Asia/Ho_Chi_Minh').format('YYMMDD');
  const randomSuffix = Math.floor(100000 + Math.random() * 900000);
  return `${datePrefix}_${randomSuffix}`;
};

const createHmacSha256 = (key, data) =>
  crypto.createHmac('sha256', key).update(data).digest('hex');

/**
 * Tạo đơn hàng thanh toán qua ZaloPay OpenAPI v2 (Sandbox / Production)
 */
const createZaloPayOrder = async (inputData, baseUrl) => {
  const cfg = getZaloPayConfig();
  const appTransId = generateAppTransId();
  const appTime = Date.now();
  const amount = Math.max(1000, Math.round(Number(inputData.amountVnd) || 0));
  const cleanBaseUrl = (baseUrl || process.env.URL || 'http://localhost:3124').replace(/\/+$/, '');
  const redirectUrl =
    process.env.ZALOPAY_REDIRECT_URL ||
    `${cleanBaseUrl}/complete-order?provider=zalopay&app_trans_id=${encodeURIComponent(appTransId)}`;
  const callbackUrl =
    process.env.ZALOPAY_CALLBACK_URL ||
    `${cleanBaseUrl}/api/v1/payment/zalopay/callback`;

  const embedData = JSON.stringify({
    redirecturl: redirectUrl,
    tourId: inputData.tourId || '',
  });

  const items = JSON.stringify([
    {
      itemid: inputData.tourId || 'TOUR',
      itemname: inputData.name || 'Tour du lịch 3TV Travel',
      itemprice: amount,
      itemquantity: 1,
    },
  ]);

  const appUser = String(inputData.userId || inputData.username || '3tv_customer');
  const description =
    inputData.description ||
    `3TV Travel - Thanh toán đơn đặt tour #${appTransId}`;

  const order = {
    app_id: Number(cfg.app_id),
    app_trans_id: appTransId,
    app_user: appUser,
    app_time: appTime,
    item: items,
    embed_data: embedData,
    amount: amount,
    description: description,
    bank_code: inputData.bankCode || '',
    callback_url: callbackUrl,
  };

  // Công thức MAC chuẩn ZaloPay v2: app_id|app_trans_id|app_user|amount|app_time|embed_data|item
  const macInput = [
    order.app_id,
    order.app_trans_id,
    order.app_user,
    order.amount,
    order.app_time,
    order.embed_data,
    order.item,
  ].join('|');

  order.mac = createHmacSha256(cfg.key1, macInput);

  const response = await axios.post(cfg.endpoint, order, {
    headers: {
      'Content-Type': 'application/json',
    },
    timeout: 15000,
  });

  if (!response.data || response.data.return_code !== 1 || !response.data.order_url) {
    const errMsg =
      (response.data && (response.data.sub_return_message || response.data.return_message)) ||
      'Không thể tạo đơn thanh toán ZaloPay';
    throw new Error(errMsg);
  }

  return {
    app_trans_id: appTransId,
    order_url: response.data.order_url,
    zp_trans_token: response.data.zp_trans_token || '',
    qr_code: response.data.qr_code || '',
  };
};

/**
 * Xác thực Callback từ máy chủ ZaloPay (dùng key2)
 */
const verifyZaloPayCallback = (dataStr, reqMac) => {
  const cfg = getZaloPayConfig();
  if (!dataStr || !reqMac || !cfg.key2) {
    return {
      isValid: false,
      return_code: -1,
      return_message: 'missing callback payload or key2',
    };
  }

  const expectedMac = createHmacSha256(cfg.key2, dataStr);
  const expectedBuf = Buffer.from(expectedMac, 'utf8');
  const actualBuf = Buffer.from(String(reqMac), 'utf8');

  const isMatch =
    expectedBuf.length === actualBuf.length &&
    crypto.timingSafeEqual(expectedBuf, actualBuf);

  if (!isMatch) {
    return {
      isValid: false,
      return_code: -1,
      return_message: 'mac not equal',
    };
  }

  let parsedData = null;
  try {
    parsedData = JSON.parse(dataStr);
  } catch (e) {
    parsedData = null;
  }

  return {
    isValid: true,
    return_code: 1,
    return_message: 'success',
    data: parsedData,
  };
};

/**
 * Truy vấn trạng thái giao dịch ZaloPay theo app_trans_id
 */
const queryZaloPayOrderStatus = async (appTransId) => {
  const cfg = getZaloPayConfig();
  const postData = {
    app_id: Number(cfg.app_id),
    app_trans_id: appTransId,
  };
  const macInput = `${postData.app_id}|${postData.app_trans_id}|${cfg.key1}`;
  postData.mac = createHmacSha256(cfg.key1, macInput);

  const response = await axios.post(
    cfg.query_endpoint,
    new URLSearchParams({
      app_id: String(postData.app_id),
      app_trans_id: postData.app_trans_id,
      mac: postData.mac,
    }).toString(),
    {
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      timeout: 15000,
    }
  );

  return response.data;
};

module.exports = {
  isMockZaloPay,
  generateAppTransId,
  createZaloPayOrder,
  verifyZaloPayCallback,
  queryZaloPayOrderStatus,
};
