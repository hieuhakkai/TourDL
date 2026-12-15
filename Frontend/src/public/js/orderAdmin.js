// Biến toàn cục
let pageCurrent = 1; // Trang hiện tại
let pageSize = 10; // Số mục mỗi trang
let totalPages = 0; // Tổng số trang
let currentStatus = 0; // Trạng thái hiện tại: 0 - Chờ xử lý
let utos = [];

// DOM Elements
const quantityPending = document.querySelector(".pending-value");
const quantityReceived = document.querySelector(".received-value");
const quantityCompleted = document.querySelector(".completed-value");
const quantityCanceled = document.querySelector(".canceled-value");
const statusButtons = document.querySelectorAll(".box__action--button .action__button");
const overviewCards = document.querySelectorAll(".overview-pendding[data-status]");
const tableData = document.querySelector(".table-row-data");
const paginationContainer = document.querySelector(".pagination");
const searchInput = document.querySelector(".action__search--text");

const STATUS_LABELS = {
    0: "Đang chờ xử lý",
    1: "Đã tiếp nhận",
    2: "Đã hoàn thành",
    "-1": "Đã hủy",
};

// Định dạng ngày
function formatDate(dateString) {
    if (!dateString) return "Không xác định";
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return "Không xác định";
    return date.toLocaleString('vi-VN', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
    });
}

// Định dạng số
function formatScientificNumber(number) {
    return Number(number || 0).toLocaleString('en-US', {
        maximumFractionDigits: 0,
    });
}

// Cập nhật trạng thái active cho nút lọc và thẻ tổng quan
function updateActiveStatusUI(status) {
    statusButtons.forEach((btn) => {
        const btnStatus = parseInt(btn.getAttribute("data-status"), 10);
        btn.classList.toggle("active", btnStatus === status);
    });
    overviewCards.forEach((card) => {
        const cardStatus = parseInt(card.getAttribute("data-status"), 10);
        card.classList.toggle("active", cardStatus === status);
    });
}

// Chuyển trạng thái đang xem
function selectStatus(status) {
    currentStatus = status;
    pageCurrent = 1;
    if (searchInput) searchInput.value = "";
    updateActiveStatusUI(status);
    getUserTourOrders(1, currentStatus);
}

// Lấy tổng số lượng đơn theo trạng thái
async function getUserTourOrdersQuantity(status) {
    try {
        const response = await axios.get(`${(window.BACKEND_URL || 'http://localhost:8080')}/api/v1/orders?pageNumber=1&size=1&status=${status}`);
        if (response.status === 200) {
            const totalElements = response.data.totalElements || 0;
            if (status === 0 && quantityPending) quantityPending.textContent = totalElements;
            if (status === 1 && quantityReceived) quantityReceived.textContent = totalElements;
            if (status === 2 && quantityCompleted) quantityCompleted.textContent = totalElements;
            if (status === -1 && quantityCanceled) quantityCanceled.textContent = totalElements;
        }
    } catch (error) {
        console.error("Lỗi khi lấy tổng số lượng:", error.response || error.message);
    }
}

// Lấy dữ liệu đơn hàng theo trạng thái và trang
async function getUserTourOrders(pageNumber, status) {
    try {
        tableData.innerHTML = `<div class="table-empty-row">Đang tải dữ liệu...</div>`;
        const response = await axios.get(`${(window.BACKEND_URL || 'http://localhost:8080')}/api/v1/orders?pageNumber=${pageNumber}&size=${pageSize}&status=${status}`);
        if (response.status === 200) {
            const data = response.data.content || [];
            totalPages = response.data.totalPages || 0;
            pageCurrent = pageNumber;
            utos = data;
            renderData(data);
            renderPagination(pageNumber, totalPages);
        }
    } catch (error) {
        console.error("Lỗi khi lấy đơn hàng:", error.response || error.message);
        tableData.innerHTML = `<div class="table-empty-row">Không thể tải dữ liệu đơn hàng. Vui lòng thử lại!</div>`;
    }
}

// Hiển thị dữ liệu trong bảng
function renderData(orders) {
    const statusLabel = STATUS_LABELS[String(currentStatus)] || "";
    const html = orders.length > 0
        ? orders.map((item) => `
            <div class="table-row">
                <div class="table-data" id="user_id">${item?.id?.userId ?? "N/A"}</div>
                <div class="table-data" id="order_id">#${item?.id?.tourOrderId ?? "N/A"}</div>
                <div class="table-data">${item?.tourOrder?.tour?.tourId || "N/A"}</div>
                <div class="table-data">${formatDate(item?.tourOrder?.orderDate)}</div>
                <div class="table-data">${formatScientificNumber(item?.tourOrder?.totalPrice)} đ</div>
                <div class="table-data">
                    <button class="table-data-view" value='{"userId": "${item?.id?.userId}", "tourOrderId": "${item?.id?.tourOrderId}"}'>
                        <i class="fa-solid fa-eye"></i> Xem
                    </button>
                </div>
            </div>`).join("")
        : `
            <div class="table-empty-row">
                Không có đơn hàng nào ở trạng thái "${statusLabel}"
            </div>`;
    tableData.innerHTML = html;
    attachViewEvents();
}

// Hiển thị phân trang
function renderPagination(currentPage, totalPages) {
    if (!totalPages || totalPages <= 0) {
        paginationContainer.innerHTML = "";
        return;
    }

    const paginationItems = [];

    if (totalPages <= 7) {
        for (let i = 1; i <= totalPages; i++) paginationItems.push(i);
    } else if (currentPage <= 4) {
        paginationItems.push(1, 2, 3, 4, 5, "...", totalPages);
    } else if (currentPage > totalPages - 4) {
        paginationItems.push(1, "...", totalPages - 4, totalPages - 3, totalPages - 2, totalPages - 1, totalPages);
    } else {
        paginationItems.push(1, "...", currentPage - 1, currentPage, currentPage + 1, "...", totalPages);
    }

    // Tạo HTML cho phân trang
    let pageHtml = `
        <div class="page-item">
            <button class="prev-page ${currentPage === 1 ? "disabled" : ""}" ${currentPage === 1 ? "disabled" : ""}>Trước</button>`;
    paginationItems.forEach((item) => {
        if (item === "...") {
            pageHtml += `<span class="dots">${item}</span>`;
        } else {
            pageHtml += `
                <button class="page-numbers ${item === currentPage ? "page-number-active active" : ""}" data-page="${item}">
                    ${item}
                </button>`;
        }
    });
    pageHtml += `
            <button class="next-page ${currentPage >= totalPages ? "disabled" : ""}" ${currentPage >= totalPages ? "disabled" : ""}>Tiếp</button>
        </div>`;

    paginationContainer.innerHTML = pageHtml;

    // Gắn sự kiện cho phân trang
    document.querySelector(".prev-page").addEventListener("click", () => {
        if (currentPage > 1) {
            pageCurrent = currentPage - 1;
            getUserTourOrders(pageCurrent, currentStatus);
        }
    });
    document.querySelector(".next-page").addEventListener("click", () => {
        if (currentPage < totalPages) {
            pageCurrent = currentPage + 1;
            getUserTourOrders(pageCurrent, currentStatus);
        }
    });
    document.querySelectorAll(".page-numbers").forEach((button) => {
        button.addEventListener("click", (e) => {
            const selectedPage = parseInt(e.target.getAttribute("data-page"), 10);
            pageCurrent = selectedPage;
            getUserTourOrders(selectedPage, currentStatus);
        });
    });
}

// Xử lý sự kiện nút trạng thái & thẻ tổng quan
statusButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
        const status = parseInt(btn.getAttribute("data-status"), 10);
        if (!Number.isNaN(status)) {
            selectStatus(status);
        }
    });
});

overviewCards.forEach((card) => {
    card.addEventListener("click", () => {
        const status = parseInt(card.getAttribute("data-status"), 10);
        if (!Number.isNaN(status)) {
            selectStatus(status);
        }
    });
});

function attachViewEvents() {
    document.querySelectorAll(".table-data-view").forEach((item) => {
        item.addEventListener("click", () => {
            const { userId, tourOrderId } = JSON.parse(item.value);
            if (userId && tourOrderId) {
                window.location.href = `/admin-order/user/${userId}/order/${tourOrderId}`;
            } else {
                alert("Lỗi: Không tìm thấy thông tin đơn hàng");
            }
        });
    });
}

// Hàm xử lý tìm kiếm đơn hàng theo mã đơn
function searchOrders(keyword) {
    if (!keyword) {
        getUserTourOrders(pageCurrent, currentStatus);
    } else {
        const cleanKeyword = keyword.replace(/^#/, "");
        const filteredOrder = utos.filter((u) => String(u?.id?.tourOrderId) === cleanKeyword);
        renderData(filteredOrder);
    }
}

// Gán sự kiện tìm kiếm cho ô nhập liệu
if (searchInput) {
    searchInput.addEventListener("input", (event) => {
        const keyword = event.target.value.trim();
        searchOrders(keyword);
    });
}

// Khởi tạo
function initOrderAdmin() {
    updateActiveStatusUI(currentStatus);
    getUserTourOrdersQuantity(0);
    getUserTourOrdersQuantity(1);
    getUserTourOrdersQuantity(2);
    getUserTourOrdersQuantity(-1);
    getUserTourOrders(1, currentStatus);
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initOrderAdmin);
} else {
    initOrderAdmin();
}