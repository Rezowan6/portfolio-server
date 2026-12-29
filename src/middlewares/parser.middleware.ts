import cookieParser from "cookie-parser";
import express from "express";

export const jsonParser = express.json({
	limit: "1mb",
});

export const urlEncodedParser = express.urlencoded({
	extended: true,
});

export const cookieParserMiddleware = cookieParser();
