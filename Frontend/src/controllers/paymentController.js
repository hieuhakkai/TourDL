const paymentService = require('../services/paymentService');
const zalopayService = require('../services/zalopayService');

const isMockPaypal = () =>
  !process.env.PAYPAL_CLIENT_ID ||
  process.env.PAYPAL_CLIENT_ID === 'your_paypal_client_id' ||
  !process.env.PAYPAL_SECRET ||
  process.env.PAYPAL_SECRET === 'your_paypal_secret';

const getRequestBaseUrl = (req) => {
  const host = req.headers['x-forwarded-host'] || req.get('host');
  if (host) {
    const rawProto = req.headers['x-forwarded-proto'] || req.protocol || 'http';
    const proto = String(rawProto).split(',')[0].trim();
    return `${proto}://${host}`.replace(/\/+$/, '');
  }
  if (process.env.APP_FRONTEND_URL) {
    return process.env.APP_FRONTEND_URL.replace(/\/+$/, '');
  }
  if (process.env.URL) {
    return process.env.URL.replace(/\/+$/, '');
  }
  return 'http://localhost:3124';
};

let handleCreateOrder = async (req, res) => {
  try {
    let data = req.body || {};
    if (data.paymentMethod === 'zalopay') {
      return handleCreateZaloPayOrder(req, res);
    }

    if (isMockPaypal()) {
      const params = new URLSearchParams({
        name: data.name || 'Tour du lịch 3TV Travel',
        description: data.description || 'Đặt tour du lịch tại 3TV Travel',
        price: data.price || '0.00',
      });
      return res.status(200).json({
        message: 'OK',
        provider: 'paypal',
        url: `/paypal-checkout?${params.toString()}`,
      });
    }
    let url = await paymentService.createOrder(data);
    return res.status(200).json({
      message: 'OK',
      provider: 'paypal',
      url: url,
    });
  } catch (error) {
    console.log('error : ', error);
    return res.status(500).json({
      message: 'Lỗi call api',
    });
  }
};

let handleCreateZaloPayOrder = async (req, res) => {
  try {
    const data = req.body || {};
    const amountVnd = Math.max(
      1000,
      Math.round(
        Number(data.amountVnd) ||
          Math.round((Number(data.price) || 0) * 23000) ||
          0
      )
    );
    const name = data.name || 'Tour du lịch 3TV Travel';
    const description =
      data.description || `Thanh toán đơn đặt tour tại 3TV Travel`;
    const tourId = data.tourId || '';

    const buildMockCheckoutResponse = () => {
      const appTransId = zalopayService.generateAppTransId();
      const params = new URLSearchParams({
        app_trans_id: appTransId,
        name: name,
        description: description,
        amount: String(amountVnd),
        tourId: tourId,
      });
      return res.status(200).json({
        message: 'OK',
        provider: 'zalopay',
        mode: 'sandbox-mock',
        app_trans_id: appTransId,
        url: `/zalopay-checkout?${params.toString()}`,
      });
    };

    if (zalopayService.isMockZaloPay()) {
      return buildMockCheckoutResponse();
    }

    const baseUrl = getRequestBaseUrl(req);
    const result = await zalopayService.createZaloPayOrder(
      {
        name,
        description,
        amountVnd,
        tourId,
        userId: res.locals.userId || data.userId || 'customer',
        bankCode: data.bankCode || '',
      },
      baseUrl
    );
    return res.status(200).json({
      message: 'OK',
      provider: 'zalopay',
      mode: 'openapi-v2',
      app_trans_id: result.app_trans_id,
      url: result.order_url,
    });
  } catch (error) {
    console.log('ZaloPay create order error:', error);
    return res.status(500).json({
      message: 'Lỗi tạo giao dịch ZaloPay',
    });
  }
};

let handleMockCheckoutPage = (req, res) => {
  const { name, description, price } = req.query;
  return res.render('customer/paypalCheckout.ejs', {
    name: name || 'Tour du lịch 3TV Travel',
    description: description || 'Đặt tour du lịch tại 3TV Travel',
    price: price || '0.00',
  });
};

let handleZaloPayCheckoutPage = (req, res) => {
  const { app_trans_id, name, description, amount, tourId } = req.query;
  const amountNum = Math.max(0, Math.round(Number(amount) || 0));
  return res.render('customer/zalopayCheckout.ejs', {
    appTransId: app_trans_id || zalopayService.generateAppTransId(),
    name: name || 'Tour du lịch 3TV Travel',
    description: description || 'Đặt tour du lịch tại 3TV Travel',
    amount: amountNum,
    amountFormatted: new Intl.NumberFormat('vi-VN').format(amountNum),
    tourId: tourId || '',
  });
};

let handleZaloPayCallback = (req, res) => {
  try {
    const { data: dataStr, mac: reqMac } = req.body || {};
    const verification = zalopayService.verifyZaloPayCallback(dataStr, reqMac);
    if (!verification.isValid) {
      return res.status(200).json({
        return_code: verification.return_code,
        return_message: verification.return_message,
      });
    }
    console.log(
      '[ZaloPay Callback] Verified transaction:',
      verification.data && verification.data.app_trans_id
    );
    return res.status(200).json({
      return_code: 1,
      return_message: 'success',
    });
  } catch (error) {
    console.error('[ZaloPay Callback] Exception:', error);
    return res.status(200).json({
      return_code: 0,
      return_message: error.message,
    });
  }
};

let handleQueryZaloPayStatus = async (req, res) => {
  try {
    const appTransId = req.body.app_trans_id || req.query.app_trans_id;
    if (!appTransId) {
      return res.status(400).json({
        message: 'Thiếu mã giao dịch app_trans_id',
      });
    }
    if (zalopayService.isMockZaloPay()) {
      return res.status(200).json({
        return_code: 1,
        return_message: 'Giao dịch thành công (Sandbox)',
        app_trans_id: appTransId,
      });
    }
    const statusData = await zalopayService.queryZaloPayOrderStatus(appTransId);
    return res.status(200).json(statusData);
  } catch (error) {
    console.error('[ZaloPay Query] Error:', error.message);
    return res.status(500).json({
      message: 'Lỗi truy vấn trạng thái giao dịch ZaloPay',
    });
  }
};

let handleCompleteOrder = async (req, res) => {
  try {
    const provider = (req.query.provider || 'paypal').toLowerCase();
    const appTransId =
      req.query.app_trans_id || req.query.apptransid || '';

    if (provider === 'zalopay') {
      // Nếu ZaloPay redirect về kèm status != 1 (ví dụ khách hủy ở cổng thật)
      if (
        req.query.status !== undefined &&
        String(req.query.status) !== '1' &&
        req.query.mock !== 'true'
      ) {
        return res.redirect('/cancel-order');
      }
      // Nếu vào trực tiếp không có status=1 và không phải mock thì kiểm tra lại với ZaloPay
      if (
        req.query.status === undefined &&
        req.query.mock !== 'true' &&
        appTransId
      ) {
        try {
          const queryRes = await zalopayService.queryZaloPayOrderStatus(appTransId);
          if (!queryRes || queryRes.return_code !== 1) {
            return res.redirect('/cancel-order');
          }
        } catch (qErr) {
          console.error('[ZaloPay Complete] Query status failed:', qErr.message);
          return res.redirect('/cancel-order');
        }
      }
      return res.render('customer/orderTourSuccess', {
        provider: 'zalopay',
        appTransId: appTransId,
      });
    }

    if (!isMockPaypal() && req.query.mock !== 'true') {
      await paymentService.capturePayment(req.query.token);
    }
    return res.render('customer/orderTourSuccess', {
      provider: 'paypal',
      appTransId: req.query.token || '',
    });
  } catch (error) {
    return res.redirect('/');
  }
};

module.exports = {
  handleCreateOrder: handleCreateOrder,
  handleCreateZaloPayOrder: handleCreateZaloPayOrder,
  handleMockCheckoutPage: handleMockCheckoutPage,
  handleZaloPayCheckoutPage: handleZaloPayCheckoutPage,
  handleZaloPayCallback: handleZaloPayCallback,
  handleQueryZaloPayStatus: handleQueryZaloPayStatus,
  handleCompleteOrder: handleCompleteOrder,
};
