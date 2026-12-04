package main

import "stockflow/internal/repository"

var seedProducts = []repository.InsertProductParams{
	{SKU: "BRS-PRM-5KG", Name: "Beras Premium 5 kg", Price: 78000, IsActive: true},
	{SKU: "MNY-GRG-2L", Name: "Minyak Goreng 2 L", Price: 36500, IsActive: true},
	{SKU: "GLP-1KG", Name: "Gula Pasir 1 kg", Price: 17500, IsActive: true},
	{SKU: "MIE-GRG-85", Name: "Mi Instan Goreng 85 g", Price: 3500, IsActive: true},
	{SKU: "TPG-TRG-1KG", Name: "Tepung Terigu 1 kg", Price: 12500, IsActive: true},
	{SKU: "TLR-AYM-10", Name: "Telur Ayam isi 10", Price: 28000, IsActive: true},
	{SKU: "KCP-MNS-600", Name: "Kecap Manis 600 ml", Price: 24500, IsActive: true},
	{SKU: "SSU-UHT-1L", Name: "Susu UHT Full Cream 1 L", Price: 19800, IsActive: true},
	{SKU: "KOP-BBK-165", Name: "Kopi Bubuk 165 g", Price: 15500, IsActive: true},
	{SKU: "TEH-CLP-25", Name: "Teh Celup isi 25", Price: 7200, IsActive: true},
	{SKU: "AIR-MNR-600-24", Name: "Air Mineral 600 ml (dus isi 24)", Price: 52000, IsActive: true},
	{SKU: "SBN-CPR-800", Name: "Sabun Cuci Piring 800 ml", Price: 15900, IsActive: true},
	{SKU: "DTJ-BBK-1800", Name: "Deterjen Bubuk 1,8 kg", Price: 42000, IsActive: true},
	{SKU: "GRM-DPR-500", Name: "Garam Dapur 500 g", Price: 4500, IsActive: true},
	{SKU: "SRP-MPL-460", Name: "Sirup Rasa Melon 460 ml", Price: 21000, IsActive: false},
	{SKU: "BSK-KLG-650", Name: "Biskuit Kaleng 650 g", Price: 65000, IsActive: false},
}
