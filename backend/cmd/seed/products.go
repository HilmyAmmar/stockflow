package main

import (
	"stockflow/internal/repository"
	"stockflow/internal/service"
)

type seedProduct struct {
	repository.InsertProductParams
	initialStock int
}

func product(sku, name string, price, initialStock int, isActive bool) seedProduct {
	return seedProduct{
		InsertProductParams: repository.InsertProductParams{SKU: sku, Name: name, Price: price, IsActive: isActive},
		initialStock:        initialStock,
	}
}

var seedProducts = []seedProduct{
	product("BRS-PRM-5KG", "Beras Premium 5 kg", 78000, 60, true),
	product("MNY-GRG-2L", "Minyak Goreng 2 L", 36500, 45, true),
	product("GLP-1KG", "Gula Pasir 1 kg", 17500, 80, true),
	product("MIE-GRG-85", "Mi Instan Goreng 85 g", 3500, 240, true),
	product("TPG-TRG-1KG", "Tepung Terigu 1 kg", 12500, 35, true),
	product("TLR-AYM-10", "Telur Ayam isi 10", 28000, 8, true),
	product("KCP-MNS-600", "Kecap Manis 600 ml", 24500, 6, true),
	product("SSU-UHT-1L", "Susu UHT Full Cream 1 L", 19800, 48, true),
	product("KOP-BBK-165", "Kopi Bubuk 165 g", 15500, 30, true),
	product("TEH-CLP-25", "Teh Celup isi 25", 7200, 55, true),
	product("AIR-MNR-600-24", "Air Mineral 600 ml (dus isi 24)", 52000, 20, true),
	product("SBN-CPR-800", "Sabun Cuci Piring 800 ml", 15900, 3, true),
	product("DTJ-BBK-1800", "Deterjen Bubuk 1,8 kg", 42000, 25, true),
	product("GRM-DPR-500", "Garam Dapur 500 g", 4500, 70, true),
	product("SRP-MPL-460", "Sirup Rasa Melon 460 ml", 21000, 12, false),
	product("BSK-KLG-650", "Biskuit Kaleng 650 g", 65000, 0, false),
}

var seedStockOuts = []struct {
	sku  string
	qty  int
	note string
}{
	{sku: "MIE-GRG-85", qty: 40, note: "Damaged carton"},
	{sku: "SSU-UHT-1L", qty: 6, note: "Expired, returned to supplier"},
}

var seedOrders = []service.CreateOrderInput{
	{Customer: "Toko Sinar Jaya", Items: []service.OrderItemInput{
		{SKU: "BRS-PRM-5KG", Qty: 5},
		{SKU: "MNY-GRG-2L", Qty: 10},
		{SKU: "GLP-1KG", Qty: 12},
	}},
	{Customer: "Warung Bu Sari", Items: []service.OrderItemInput{
		{SKU: "MIE-GRG-85", Qty: 48},
		{SKU: "TEH-CLP-25", Qty: 6},
	}},
}
