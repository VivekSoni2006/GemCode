import "dotenv/config";
import mongoose from "mongoose";

const URI = process.env.MONGODB_URI;

const connectDB = async () =>{
    try {
        await mongoose.connect(URI);
        console.log("Connection Successful to MONGODB");
        
    } catch (error) {
        console.error("Failed to connect to MONGODB");
        process.exit(1);
    }

};

export default connectDB;