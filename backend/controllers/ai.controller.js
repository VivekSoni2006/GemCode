
import {generateResult} from "../services/ai.service.js";

const getResult = async (req, res) => {
    try {
        const { prompt } = req.query;

        if (!prompt) {
            return res.status(400).json({
                error: "Prompt is required"
            });
        }

        const result = await generateResult(prompt);

        return res.status(200).send(result);

    } catch (err) {
        console.error("AI Controller Error:", err);

        return res.status(500).json({
            error: err.message
        });
    }
};

export default {
    getResult
};
