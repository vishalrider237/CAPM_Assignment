const cds = require('@sap/cds');
const axios = require('axios');

module.exports = cds.service.impl(async function () {
    
    const { Products, Suppliers, StockMovements } = this.entities;

    
    this.on('fetchSupplier', async (req) => {
        const { productID } = req.data;
        const product = await SELECT.one.from(Products).where({ ID: productID });
        if (!product) {
            req.error(404, `Product with ID ${productID} not found.`);
        }
        try {
            
           const supplierId = Math.floor(Math.random() * 28) + 1;;
            const apiUrl = `https://services.odata.org/V2/Northwind/Northwind.svc/Suppliers(${supplierId})?$format=json`;
           
            const response = await axios.get(apiUrl);
            const data = response.data;
            const supplierData = data.d;
              console.log('supplierData;',supplierData)
           
            if (!supplierData.CompanyName) {
                req.error(400, 'Supplier CompanyName is missing from API response.');
            }
            let supplier = await SELECT.one.from(Suppliers).where({ ID: supplierData.SupplierID.toString() });
            if (!supplier) {
              
                supplier = await INSERT.into(Suppliers).entries({
                    ID: supplierData.SupplierID.toString(),
                    name: supplierData.CompanyName,
                    contactName: supplierData.ContactName || '',
                    city: supplierData.City || '',
                    country: supplierData.Country || '',
                    phone: supplierData.Phone || ''
                });
            }
            await UPDATE(Products).set({ supplier_ID: supplierData.SupplierID.toString() }).where({ ID: productID });

            return `Supplier ${supplierData.CompanyName} linked to product ${product.name}`;
        } catch (err) {
            console.error(err);
            req.error(500, 'Error fetching supplier from external API.');
        }
    });

   
    this.on('addStock', async (req) => {
        const { productID, quantity } = req.data;

       
        const product = await SELECT.one.from(Products).where({ ID: productID });
        if (!product) req.error(404, `Product ${productID} not found`);

      
        if (quantity <= 0) req.error(400, 'Quantity must be greater than 0');

      
        const newStock = product.stock + quantity;
        await UPDATE(Products).set({ stock: newStock }).where({ ID: productID });

       
        await INSERT.into(StockMovements).entries({
            ID: cds.utils.uuid(),
            product_ID: productID,
            movementType: 'IN',
            quantity,
            movementAt: new Date()
        });

        return newStock;
    });

   
    this.on('removeStock', async (req) => {
        const { productID, quantity } = req.data;

       
        const product = await SELECT.one.from(Products).where({ ID: productID });
        if (!product) req.error(404, `Product ${productID} not found`);

      
        if (quantity <= 0) req.error(400, 'Quantity must be greater than 0');

       
        if (product.stock - quantity < 0) req.error(400, 'Insufficient stock. Cannot go negative.');

       
        const newStock = product.stock - quantity;
        await UPDATE(Products).set({ stock: newStock }).where({ ID: productID });

      
        await INSERT.into(StockMovements).entries({
            ID: cds.utils.uuid(),
            product_ID: productID,
            movementType: 'OUT',
            quantity,
            movementAt: new Date()
        });

        return newStock;
    });

});
