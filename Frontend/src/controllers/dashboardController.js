const axios = require('../utils/axios.js');
let getDashBoard = async (req, res) => {
  let cookies = req.headers.cookie;
  let axiosConfig = {
    headers: {
      Cookie: cookies, // Gắn cookie vào trong headers
    },
    withCredentials: true, // Gắn thông tin xác thực
  };
  const backendUrl = (
    process.env.BACKEND_API_URL ||
    process.env.URL_BACK_END ||
    'http://localhost:8080'
  ).replace(/\/+$/, '');
  const frontendUrl = `http://localhost:${process.env.PORT || 3124}`;
  const revenue = await axios.get(`${backendUrl}/api/v1/Revenue/MONTH`);
  const topTour = await axios.get(`${backendUrl}/api/v1/TopTour?type=MONTH`);

  const totalAccountCustomer = await axios.get(
    `${backendUrl}/api/User/TotalUsers`
  );
  const totalTourOrder = await axios.get(
    `${backendUrl}/api/v1/TourOrders/TourOrdersByType/MONTH`
  );
  const topCustomer = await axios.get(
    `${frontendUrl}/api/v1/users-top?month=3`,
    axiosConfig
  );

  let data = {
    revenue: revenue,
    topTour: topTour,
    totalAccountCustomer: totalAccountCustomer,
    totalTourOrder: totalTourOrder,
    topCustomer: topCustomer.data,
  };
  return res.render('admin/dashboard.ejs', { data: data });
};
module.exports = { getDashBoard: getDashBoard };
