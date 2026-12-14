const paymentService = require('../services/paymentService');

const isMockPaypal = () =>
  !process.env.PAYPAL_CLIENT_ID ||
  process.env.PAYPAL_CLIENT_ID === 'your_paypal_client_id' ||
  !process.env.PAYPAL_SECRET ||
  process.env.PAYPAL_SECRET === 'your_paypal_secret';

let handleCreateOrder = async (req, res) => {
  try {
    if (isMockPaypal()) {
      return res.status(200).json({
        message: 'OK',
        url: '/complete-order?mock=true',
      });
    }
    let data = req.body;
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
  handleCompleteOrder: handleCompleteOrder,
};
