const paymentService = require('../services/paymentService');

const isMockPaypal = () =>
  !process.env.PAYPAL_CLIENT_ID ||
  process.env.PAYPAL_CLIENT_ID === 'your_paypal_client_id' ||
  !process.env.PAYPAL_SECRET ||
  process.env.PAYPAL_SECRET === 'your_paypal_secret';

let handleCreateOrder = async (req, res) => {
  try {
    let data = req.body || {};
    if (isMockPaypal()) {
      const params = new URLSearchParams({
        name: data.name || 'Tour du lịch 3TV Travel',
        description: data.description || 'Đặt tour du lịch tại 3TV Travel',
        price: data.price || '0.00',
      });
      return res.status(200).json({
        message: 'OK',
        url: `/paypal-checkout?${params.toString()}`,
      });
    }
    let url = await paymentService.createOrder(data);
    return res.status(200).json({
      message: 'OK',
      url: url,
    });
  } catch (error) {
    console.log('error : ', error);
    return res.status(500).json({
      message: 'Lỗi call api',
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

let handleCompleteOrder = async (req, res) => {
  try {
    if (!isMockPaypal() && req.query.mock !== 'true') {
      await paymentService.capturePayment(req.query.token);
    }
    return res.render('customer/orderTourSuccess');
  } catch (error) {
    return res.redirect('/');
  }
};

module.exports = {
  handleCreateOrder: handleCreateOrder,
  handleMockCheckoutPage: handleMockCheckoutPage,
  handleCompleteOrder: handleCompleteOrder,
};
