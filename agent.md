Project: Bakala POS – SaaS Grocery Point of Sale for Saudi Arabia

1. Project Objective

Build a modern, production-oriented, multi-tenant SaaS Point of Sale (POS) application for small grocery shops (Bakala / بقالة) in Saudi Arabia.

The product will initially target independent grocery stores and small retailers.

Target subscription:

Standard Plan: 149 SAR/month

One shop / branch

One primary POS register

Product and inventory management

ZATCA Phase 1 and Phase 2 invoicing

Sales, returns and reporting

Arabic and English interfaces

The application must be easy for non-technical shop owners and cashiers to operate.

2. Mandatory Architecture

Frontend – Bakala POS

Nuxt.js

Vue 3

TypeScript

Tailwind CSS

Pinia

Nuxt UI or an equivalent consistent component library

REST API communication

The frontend must contain no ZATCA signing logic, private keys, CSID secrets or direct ZATCA gateway calls.

3. Development Principles

Follow these rules throughout development:

Work incrementally, one phase at a time.

Inspect the existing code before making changes.

Never rewrite working modules unnecessarily.

Prefer reusable components and services.

Use TypeScript types for frontend API contracts.

Keep frontend, POS backend and ZATCA service responsibilities separate.

Never place secrets or private credentials in frontend code.

Do not introduce unnecessary packages or complex architecture.

4. UI/UX Requirements

Design a modern, clean and professional retail POS interface.

The design should be:

Minimal

Fast

Responsive

Easy for cashiers

Suitable for touchscreen computers

Optimized for desktop POS screens

Usable on tablets and mobile devices

Support:

Arabic RTL

English LTR

Language switching

Consistent spacing and typography

Reusable form components

Consistent buttons, dialogs and tables

Keyboard-friendly navigation

Prioritize the cashier checkout screen over decorative dashboards.

5. Required Modules

Authentication:

Login

Registration

Forgot password

Business onboarding

User profile

Role-based permissions

Business Management:

Business profile

VAT registration number

Branch information

Address and contact details

EGS configuration reference

Subscription details

Dashboard:

Today's sales

Monthly sales

Total transactions

Low-stock products

Recent invoices

Sales overview

Product Management:

Product creation and editing

Product categories

SKU

Barcode

Purchase price

Selling price

VAT rate

Unit of measurement

Product image

Bulk import and export

POS Checkout:

Barcode scanner input

Product search

Product grid

Shopping cart

Quantity adjustment

Discounts

VAT calculation

Payment selection

Cash and card payment recording

Sale completion

Receipt printing

Sales Management:

Sales history

Invoice details

Sales returns

Credit notes

Debit notes

Payment records

Invoice status

Inventory:

Automatic stock deduction

Stock adjustments

Stock movement history

Low-stock notifications

Inventory valuation

Reporting:

Daily sales

Monthly sales

Product sales

Payment method breakdown

VAT summary

Cashier closing report

Settings:

Business profile

VAT settings

Invoice settings

Users and permissions

Language

Receipt configuration